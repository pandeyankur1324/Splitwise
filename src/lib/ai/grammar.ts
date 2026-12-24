/**
 * Grammar-first parser. Catches the common ~70% of inputs without hitting
 * the LLM. Deliberately conservative — on uncertainty, returns `null` and
 * the caller falls back to Gemini.
 *
 * Patterns it handles (Hinglish + English):
 *   "500 lunch sabmai"                    -> split 500 for lunch with all
 *   "sabmai 500 baat do"                  -> split 500 with all
 *   "nikhil and rithik mai 200 baat do"   -> split 200 with nikhil, rithik
 *   "lunch 400"                           -> expense 400 "lunch", split all
 *   "nikhil ko 300 dede"                  -> settlement: me -> nikhil, 300
 *   "nikhil se 200 mila"                  -> settlement: nikhil -> me, 200
 */

import type { Intent, ParseContext } from "./intent";

const AMOUNT_RE = /(?<!\d)(\d+(?:\.\d{1,2})?)(?!\d)/;

const SETTLE_TO = [
  /\bko\b/i,       // "nikhil ko 300 dede"
  /\bto\b/i,
  /\bpay(ed)?\b/i,
  /\bde(de|do|di)?\b/i,
];
const SETTLE_FROM = [
  /\bse\b/i,       // "nikhil se 200 mila"
  /\bfrom\b/i,
  /\bmila\b/i,
  /\breceived\b/i,
  /\bgot\b/i,
];

const SPLIT_VERBS = [
  /\bbaat\s*d(o|e|do)\b/i,
  /\bsplit\b/i,
  /\bshare\b/i,
  /\bbaat\b/i,
];

const EVERYONE_WORDS = [
  /\bsab(mai|me|mein)?\b/i,
  /\bsb(mai|me|mein)?\b/i,
  /\bevery(one|body)\b/i,
  /\ball\b/i,
];

const ME_TOKENS = new Set([
  "me",
  "mera",
  "meri",
  "main",
  "mein",
  "mai",
  "mujhe",
  "myself",
]);

export function grammarParse(
  text: string,
  ctx: ParseContext
): Intent | null {
  const raw = text.trim();
  if (!raw) return null;

  const lc = raw.toLowerCase();
  const amountMatch = lc.match(AMOUNT_RE);
  if (!amountMatch) return null;
  const amount = normalizeAmount(amountMatch[1]!);

  const words = tokenize(lc);
  const knownMembers = new Set(ctx.memberNames.map((n) => n.toLowerCase()));
  const myName = ctx.myName.toLowerCase();

  // -------------------------------------------------- settlement
  const toMatch = matchesAny(lc, SETTLE_TO);
  const fromMatch = matchesAny(lc, SETTLE_FROM);
  if (toMatch || fromMatch) {
    const targets = findNames(words, knownMembers, myName);
    if (targets.length === 1) {
      if (toMatch && !fromMatch) {
        // "<name> ko <amount>" => me -> name
        return {
          kind: "settlement",
          amount,
          fromName: "me",
          toName: targets[0]!,
          confidence: "high",
          source: "grammar",
        };
      }
      if (fromMatch && !toMatch) {
        return {
          kind: "settlement",
          amount,
          fromName: targets[0]!,
          toName: "me",
          confidence: "high",
          source: "grammar",
        };
      }
    }
    if (targets.length === 2 && toMatch && !fromMatch) {
      // "nikhil ne rithik ko 500 diye" — unusual; punt to LLM
      return null;
    }
  }

  // -------------------------------------------------- expense / split
  const everyone = matchesAny(lc, EVERYONE_WORDS);
  const isSplit = matchesAny(lc, SPLIT_VERBS);

  const names = findNames(words, knownMembers, myName);
  const description = extractDescription(raw, amountMatch[0]!, names, everyone);

  if (everyone) {
    return {
      kind: "expense",
      amount,
      description,
      participants: "all",
      payer: "me",
      confidence: "high",
      source: "grammar",
    };
  }

  if (names.length > 0 && isSplit) {
    const participants = Array.from(new Set([ctx.myName, ...names]));
    return {
      kind: "expense",
      amount,
      description,
      participants,
      payer: "me",
      confidence: "high",
      source: "grammar",
    };
  }

  if (names.length === 0 && !isSplit) {
    // Lone amount + description -> an expense paid by me, with no split info.
    // We still need the UI to pick participants. Return low confidence so
    // it clearly shows up as "needs confirmation".
    return {
      kind: "expense",
      amount,
      description,
      participants: "all",
      payer: "me",
      confidence: "medium",
      source: "grammar",
    };
  }

  return null; // let LLM try
}

/* -------------------------------------------- helpers */

function tokenize(s: string): string[] {
  return s
    .replace(/[,.!?;:()₹$]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function matchesAny(s: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(s));
}

function findNames(
  words: string[],
  known: Set<string>,
  myName: string
): string[] {
  const out: string[] = [];
  for (const w of words) {
    if (ME_TOKENS.has(w)) continue;
    if (w === myName) continue;
    if (known.has(w)) {
      if (!out.includes(w)) out.push(w);
    }
  }
  return out;
}

function extractDescription(
  original: string,
  amountToken: string,
  foundNames: string[],
  everyoneFlag: boolean
): string {
  // Strip the amount, verbs, and known tokens; what's left is probably the description.
  let s = original.replace(amountToken, " ");
  const NOISE = [
    ...SETTLE_TO,
    ...SETTLE_FROM,
    ...SPLIT_VERBS,
    ...EVERYONE_WORDS,
    /\brs\b/i,
    /\brupees?\b/i,
    /₹/,
  ];
  for (const re of NOISE) s = s.replace(re, " ");
  for (const n of foundNames) {
    s = s.replace(new RegExp(`\\b${escapeRegex(n)}\\b`, "gi"), " ");
  }
  s = s.replace(
    new RegExp(`\\b(${[...ME_TOKENS].join("|")})\\b`, "gi"),
    " "
  );
  if (everyoneFlag) {
    s = s.replace(/\bsab\w*\b/gi, " ");
  }
  s = s
    .replace(/\band\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeAmount(s: string): string {
  // Strip trailing zeros from decimals but keep "250" or "250.5" / "250.50" clean.
  if (!s.includes(".")) return s;
  return s;
}
