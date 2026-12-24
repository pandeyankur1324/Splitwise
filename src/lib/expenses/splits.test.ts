import { describe, expect, it } from "vitest";
import { computeSplits, SplitError } from "./splits";

const sum = (r: { oweMinor: bigint }[]) => r.reduce((a, b) => a + b.oweMinor, 0n);

describe("computeSplits", () => {
  it("equal split sums exactly and spreads the remainder", () => {
    const r = computeSplits("equal", 1000n, [{ userId: "a" }, { userId: "b" }, { userId: "c" }]);
    expect(r.map((x) => x.oweMinor)).toEqual([334n, 333n, 333n]);
    expect(sum(r)).toBe(1000n);
  });

  it("dedupes repeated people", () => {
    const r = computeSplits("equal", 1000n, [{ userId: "a" }, { userId: "a" }, { userId: "b" }]);
    expect(r).toHaveLength(2);
  });

  it("exact: accepts amounts that match the total", () => {
    const r = computeSplits("exact", 25050n, [
      { userId: "a", value: "100" },
      { userId: "b", value: "150.50" },
    ]);
    expect(r.map((x) => x.oweMinor)).toEqual([10000n, 15050n]);
    expect(r[1]!.inputValue).toBe(15050n);
  });

  it("exact: rejects mismatched totals with a helpful message", () => {
    expect(() =>
      computeSplits("exact", 10000n, [
        { userId: "a", value: "40" },
        { userId: "b", value: "50" },
      ])
    ).toThrow(/short by 10\.00/);
    expect(() =>
      computeSplits("exact", 10000n, [
        { userId: "a", value: "60" },
        { userId: "b", value: "50" },
      ])
    ).toThrow(/over by 10\.00/);
  });

  it("exact: rejects missing or malformed values", () => {
    expect(() => computeSplits("exact", 100n, [{ userId: "a", value: "" }])).toThrow(SplitError);
    expect(() => computeSplits("exact", 100n, [{ userId: "a", value: "-1" }])).toThrow(SplitError);
  });

  it("percent: splits by percentage and sums exactly", () => {
    const r = computeSplits("percent", 10000n, [
      { userId: "a", value: "33.33" },
      { userId: "b", value: "33.33" },
      { userId: "c", value: "33.34" },
    ]);
    expect(sum(r)).toBe(10000n);
    expect(r[0]!.inputValue).toBe(3333n);
  });

  it("percent: must total 100", () => {
    expect(() =>
      computeSplits("percent", 10000n, [
        { userId: "a", value: "50" },
        { userId: "b", value: "40" },
      ])
    ).toThrow(/must total 100%/);
  });

  it("shares: weights by whole-number shares", () => {
    const r = computeSplits("share", 900n, [
      { userId: "a", value: "1" },
      { userId: "b", value: "2" },
    ]);
    expect(r.map((x) => x.oweMinor)).toEqual([300n, 600n]);
  });

  it("zero-weight people owe nothing and never absorb rounding", () => {
    const r = computeSplits("share", 100n, [
      { userId: "a", value: "1" },
      { userId: "b", value: "1" },
      { userId: "c", value: "1" },
      { userId: "d", value: "0" },
    ]);
    expect(r[3]!.oweMinor).toBe(0n);
    expect(sum(r)).toBe(100n);
  });

  it("shares: rejects decimals and all-zero", () => {
    expect(() => computeSplits("share", 100n, [{ userId: "a", value: "1.5" }])).toThrow(SplitError);
    expect(() => computeSplits("share", 100n, [{ userId: "a", value: "0" }])).toThrow(SplitError);
  });
});
