import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth/current-user";
import { listGroupsForUser } from "@/lib/groups/queries";
import { listPeople } from "@/lib/people/queries";
import { grammarParse } from "@/lib/ai/grammar";
import { geminiParse } from "@/lib/ai/gemini";
import { rateLimit } from "@/lib/auth/rate-limit";

const bodySchema = z.object({ text: z.string().min(1).max(500) });

// Keeps the LLM prompt small for users with big address books.
const MAX_CONTEXT_NAMES = 50;

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  // Simple per-user cap so one user can't burn the Gemini quota.
  const rl = rateLimit(`ai:${user.id}`, 60, 60 * 60 * 1000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests. Try again later." },
      { status: 429 }
    );
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [groups, people] = await Promise.all([
    listGroupsForUser(user.id),
    listPeople(user.id),
  ]);

  const myFirst = firstToken(user.name).toLowerCase();
  const memberNames = [
    ...new Set(
      people
        .map((p) => firstToken(p.name))
        .filter((n) => n && n.toLowerCase() !== myFirst)
    ),
  ].slice(0, MAX_CONTEXT_NAMES);

  const ctx = {
    memberNames,
    groupNames: groups.map((g) => g.name).slice(0, MAX_CONTEXT_NAMES),
    myName: firstToken(user.name),
  };

  // 1) Grammar first — most inputs never hit Gemini.
  const grammar = grammarParse(parsed.data.text, ctx);
  if (grammar && grammar.kind !== "unknown" && grammar.confidence === "high") {
    return NextResponse.json({ intent: grammar });
  }

  // 2) Gemini fallback
  const llm = await geminiParse(parsed.data.text, ctx);
  if (llm) {
    return NextResponse.json({ intent: llm });
  }

  // 3) If Gemini is unavailable or failed, return whatever grammar found,
  //    or an "unknown" intent so the UI can fall back to the manual form.
  if (grammar) {
    return NextResponse.json({ intent: grammar });
  }
  return NextResponse.json({
    intent: {
      kind: "unknown",
      reason: "Try: `500 lunch sabmai` or `nikhil ko 300 dede`",
      source: "grammar",
    },
  });
}

function firstToken(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
