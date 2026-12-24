/**
 * The typed output of either the grammar parser or the Gemini fallback.
 * Both producers must return this shape so the UI doesn't care which path ran.
 */

export type Intent =
  | {
      kind: "expense";
      amount: string;            // decimal string, e.g. "500" or "500.50"
      description: string;       // free text — can be ""
      // Names the user mentioned, resolved against known members where possible.
      // "all" means "split with everyone in the active group".
      participants: string[] | "all";
      // Optional: who paid. "me" if omitted.
      payer: string | "me";
      confidence: "high" | "medium" | "low";
      source: "grammar" | "llm";
    }
  | {
      kind: "settlement";
      amount: string;
      fromName: string | "me";   // who paid
      toName: string;            // who received
      confidence: "high" | "medium" | "low";
      source: "grammar" | "llm";
    }
  | {
      kind: "unknown";
      reason: string;
      source: "grammar" | "llm";
    };

export type ParseContext = {
  // Active-group member names (lowercased), to help resolve participants.
  memberNames: string[];
  // Current user's name, so "me" / "main" / "mujhe" references work.
  myName: string;
};
