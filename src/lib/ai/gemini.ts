/**
 * Minimal Gemini client. Uses the REST endpoint directly — no SDK — so we
 * can keep the bundle small and the dependency tree clean.
 *
 * Model: gemini-2.0-flash-exp (fast + cheap; plenty smart for this task).
 * Response is strict JSON via responseMimeType + responseSchema.
 */

import type { Intent, ParseContext } from "./intent";

const MODEL = "gemini-2.0-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const SYSTEM_PROMPT =
  `You convert short Hinglish/English expense commands into JSON. ` +
  `Return ONLY JSON matching the schema. ` +
  `"baat do" = split equally; "sabmai"/"all" = split with everyone. ` +
  `"X ko Y dede" = settlement from me to X. ` +
  `"X se Y mila" = settlement from X to me. ` +
  `Names must be chosen from the provided people list only. ` +
  `If a group from the groups list is mentioned (e.g. "goa group"), put its name in "group"; otherwise leave it empty. ` +
  `If unclear, set kind=unknown with a short reason.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    kind: { type: "STRING", enum: ["expense", "settlement", "unknown"] },
    amount: { type: "STRING" },
    description: { type: "STRING" },
    participants: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    payer: { type: "STRING" },
    fromName: { type: "STRING" },
    toName: { type: "STRING" },
    group: { type: "STRING" },
    reason: { type: "STRING" },
  },
  required: ["kind"],
};

type RawResponse = {
  kind: "expense" | "settlement" | "unknown";
  amount?: string;
  description?: string;
  participants?: string[];
  payer?: string;
  fromName?: string;
  toName?: string;
  group?: string;
  reason?: string;
};

export async function geminiParse(
  text: string,
  ctx: ParseContext
): Promise<Intent | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null; // Caller treats null as "LLM unavailable"

  const compactContext = `groups:${ctx.groupNames.join(",")}|people:${ctx.memberNames.join(",")}|me:${ctx.myName}`;
  const userText = `${compactContext}\ninput: ${text}`;

  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: "user", parts: [{ text: userText }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.1,
      maxOutputTokens: 200,
    },
  };

  try {
    const res = await fetch(`${ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      // No streaming — we want the full object in one go.
    });
    if (!res.ok) {
      console.warn("[gemini] non-200:", res.status, await res.text());
      return null;
    }
    const data = (await res.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
      }[];
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RawResponse;
    return toIntent(parsed);
  } catch (e) {
    console.warn("[gemini] parse failed:", e);
    return null;
  }
}

function toIntent(r: RawResponse): Intent {
  if (r.kind === "expense") {
    return {
      kind: "expense",
      amount: r.amount ?? "0",
      description: r.description ?? "",
      participants: r.participants && r.participants.length ? r.participants : "all",
      payer: r.payer ?? "me",
      group: r.group?.trim() || null,
      confidence: "medium",
      source: "llm",
    };
  }
  if (r.kind === "settlement") {
    return {
      kind: "settlement",
      amount: r.amount ?? "0",
      fromName: r.fromName ?? "me",
      toName: r.toName ?? "",
      group: r.group?.trim() || null,
      confidence: "medium",
      source: "llm",
    };
  }
  return {
    kind: "unknown",
    reason: r.reason ?? "Could not understand",
    source: "llm",
  };
}
