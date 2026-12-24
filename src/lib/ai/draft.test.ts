import { describe, expect, it } from "vitest";
import { draftFromExpense, draftFromSettlement, type Directory } from "./draft";
import type { Intent } from "./intent";

const ankur = { userId: "me", name: "Ankur Pandey" };
const rithik = { userId: "r", name: "Rithik Rao" };
const kartikey = { userId: "k", name: "Kartikey Jain" };
const nikhil = { userId: "n", name: "Nikhil Sharma" };

const dir: Directory = {
  meId: "me",
  meName: "Ankur Pandey",
  groups: [
    { id: "g-goa", name: "Goa Trip" },
    { id: "g-flat", name: "Flat" },
  ],
  membersByGroup: {
    "g-goa": [ankur, rithik, nikhil],
    "g-flat": [ankur, kartikey],
  },
  people: [rithik, kartikey, nikhil],
};

type Expense = Extract<Intent, { kind: "expense" }>;
const expense = (over: Partial<Expense>): Expense => ({
  kind: "expense",
  amount: "500",
  description: "",
  participants: "all",
  payer: "me",
  group: null,
  confidence: "high",
  source: "grammar",
  ...over,
});

describe("draftFromExpense", () => {
  it("'500 split with everyone in goa group' -> Goa group, all its members", () => {
    const d = draftFromExpense(expense({ group: "Goa Trip" }), dir);
    expect(d).toMatchObject({ mode: "group", groupId: "g-goa", amount: "500", payerId: "me" });
    expect([...d.participantIds].sort()).toEqual(["me", "n", "r"]);
    expect(d.notes).toEqual([]);
  });

  it("'split 200 between rithik, kartikey & me' -> people mode, exactly those three", () => {
    const d = draftFromExpense(
      expense({ amount: "200", participants: ["Ankur", "rithik", "kartikey"] }),
      dir
    );
    expect(d.mode).toBe("people");
    expect(d.groupId).toBe("");
    expect([...d.participantIds].sort()).toEqual(["k", "me", "r"]);
  });

  it("everyone with several groups and none named asks which group", () => {
    const d = draftFromExpense(expense({}), dir);
    expect(d).toMatchObject({ mode: "group", groupId: "" });
    expect(d.notes[0]).toMatch(/Which group/);
  });

  it("everyone with a single group uses it", () => {
    const one: Directory = {
      ...dir,
      groups: [dir.groups[1]!],
      membersByGroup: { "g-flat": dir.membersByGroup["g-flat"]! },
    };
    expect(draftFromExpense(expense({}), one)).toMatchObject({ groupId: "g-flat", mode: "group" });
  });

  it("an unknown group name is reported, not guessed", () => {
    const d = draftFromExpense(expense({ group: "Atlantis" }), dir);
    expect(d.notes.join(" ")).toMatch(/Atlantis/);
  });

  it("a name that isn't in the named group is reported", () => {
    const d = draftFromExpense(
      expense({ group: "Goa Trip", participants: ["Ankur", "kartikey"] }),
      dir
    );
    expect(d.mode).toBe("group");
    expect(d.notes.join(" ")).toMatch(/kartikey.*in that group/);
  });

  it("an unknown person outside a group says to add them as a friend", () => {
    const d = draftFromExpense(expense({ participants: ["Ankur", "zed"] }), dir);
    expect(d.mode).toBe("people");
    expect(d.notes.join(" ")).toMatch(/zed.*friend/);
  });

  it("a payer other than me is resolved", () => {
    const d = draftFromExpense(
      expense({ payer: "rithik", participants: ["Ankur", "rithik"] }),
      dir
    );
    expect(d.payerId).toBe("r");
  });
});

describe("draftFromSettlement", () => {
  type Settle = Extract<Intent, { kind: "settlement" }>;
  const settle = (over: Partial<Settle>): Settle => ({
    kind: "settlement",
    amount: "300",
    fromName: "me",
    toName: "nikhil",
    group: null,
    confidence: "high",
    source: "grammar",
    ...over,
  });

  it("no group named -> friends ledger, lists groups both belong to", () => {
    expect(draftFromSettlement(settle({}), dir)).toMatchObject({
      ok: true,
      fromUserId: "me",
      toUserId: "n",
      groupId: null,
      eligibleGroupIds: ["g-goa"],
    });
  });

  it("a named group both people are in is preselected", () => {
    expect(draftFromSettlement(settle({ group: "goa" }), dir)).toMatchObject({
      ok: true,
      groupId: "g-goa",
    });
  });

  it("a named group one person isn't in falls back to no group", () => {
    expect(draftFromSettlement(settle({ group: "Flat" }), dir)).toMatchObject({
      ok: true,
      groupId: null,
    });
  });

  it("unresolvable people give an error", () => {
    expect(draftFromSettlement(settle({ toName: "zed" }), dir)).toMatchObject({ ok: false });
  });
});
