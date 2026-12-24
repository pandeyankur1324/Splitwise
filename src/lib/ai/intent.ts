/**
 * The typed output of either the grammar parser or the Gemini fallback.
 * Both producers must return this shape so the UI doesn't care which path ran.
 */

export type Intent =
  | {
      kind: "expense";
      amount: string;            // decimal string, e.g. "500" or "500.50"
      description: string;       // free text — can be ""
      // Names the user mentioned, resolved against known people where possible.
      // "all" means "split with everyone in the group".
      participants: string[] | "all";
      // Optional: who paid. "me" if omitted.
      payer: string | "me";
      // Name of a group the user mentioned ("goa group"), as it appears in the group list.
      group: string | null;
      confidence: "high" | "medium" | "low";
      source: "grammar" | "llm";
    }
  | {
      kind: "settlement";
      amount: string;
      fromName: string | "me";   // who paid
      toName: string;            // who received
      group: string | null;
      confidence: "high" | "medium" | "low";
      source: "grammar" | "llm";
    }
  | {
      kind: "unknown";
      reason: string;
      source: "grammar" | "llm";
    };

export type ParseContext = {
  // First names of everyone the user can reference (friends + people in their groups).
  memberNames: string[];
  // Names of the user's groups, so "goa group" can be recognised.
  groupNames: string[];
  // Current user's name, so "me" / "main" / "mujhe" references work.
  myName: string;
};
