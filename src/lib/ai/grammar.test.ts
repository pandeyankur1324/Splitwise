import { describe, expect, it } from "vitest";
import { grammarParse } from "./grammar";

const ctx = { memberNames: ["nikhil", "rithik", "ankit"], myName: "Ankur" };

describe("grammarParse", () => {
  it("'sbmai 500 baat do' splits 500 with everyone", () => {
    const r = grammarParse("sbmai 500 baat do", ctx);
    expect(r).toMatchObject({
      kind: "expense",
      amount: "500",
      participants: "all",
      confidence: "high",
      source: "grammar",
    });
  });

  it("'sabmai 500 baat do' also works", () => {
    expect(grammarParse("sabmai 500 baat do", ctx)).toMatchObject({
      kind: "expense",
      participants: "all",
    });
  });

  it("'nikhil and rithik mai 200 baat do' splits with named people + me", () => {
    const r = grammarParse("nikhil and rithik mai 200 baat do", ctx);
    expect(r).toMatchObject({ kind: "expense", amount: "200", description: "" });
    if (r?.kind === "expense" && r.participants !== "all") {
      expect([...r.participants].sort()).toEqual(["Ankur", "nikhil", "rithik"]);
    } else {
      throw new Error("expected explicit participants");
    }
  });

  it("'500 lunch sabmai' keeps the description", () => {
    expect(grammarParse("500 lunch sabmai", ctx)).toMatchObject({
      kind: "expense",
      amount: "500",
      description: "lunch",
      participants: "all",
    });
  });

  it("'nikhil ko 300 dede' is a settlement me -> nikhil", () => {
    expect(grammarParse("nikhil ko 300 dede", ctx)).toMatchObject({
      kind: "settlement",
      amount: "300",
      fromName: "me",
      toName: "nikhil",
      confidence: "high",
    });
  });

  it("'nikhil se 200 mila' is a settlement nikhil -> me", () => {
    expect(grammarParse("nikhil se 200 mila", ctx)).toMatchObject({
      kind: "settlement",
      amount: "200",
      fromName: "nikhil",
      toName: "me",
    });
  });

  it("'lunch 400' is a medium-confidence expense (needs confirmation)", () => {
    expect(grammarParse("lunch 400", ctx)).toMatchObject({
      kind: "expense",
      amount: "400",
      description: "lunch",
      confidence: "medium",
    });
  });

  it("decimal amounts are preserved", () => {
    expect(grammarParse("sabmai 250.50 baat do", ctx)).toMatchObject({
      amount: "250.50",
    });
  });

  it("returns null when there is no amount", () => {
    expect(grammarParse("hello there", ctx)).toBeNull();
    expect(grammarParse("", ctx)).toBeNull();
  });
});
