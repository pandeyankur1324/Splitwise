import { describe, expect, it } from "vitest";
import {
  toMinor,
  fromMinor,
  splitEvenly,
  splitByShares,
  splitByBps,
  formatMoney,
} from "./money";

describe("money conversions", () => {
  it("round-trips major -> minor -> major", () => {
    expect(toMinor("123.45")).toBe(12345n);
    expect(fromMinor(12345n)).toBe("123.45");
    expect(toMinor("0.05")).toBe(5n);
    expect(toMinor("100")).toBe(10000n);
  });

  it("handles negatives", () => {
    expect(toMinor("-7.50")).toBe(-750n);
    expect(fromMinor(-750n)).toBe("-7.50");
  });

  it("formats INR with Indian grouping", () => {
    expect(formatMoney(1234567n, "INR")).toBe("₹12,345.67");
  });
});

describe("splitEvenly", () => {
  it("sum always equals total, even with indivisible amounts", () => {
    const parts = splitEvenly(10000n, 3);
    expect(parts.reduce((a, b) => a + b, 0n)).toBe(10000n);
    expect(parts).toEqual([3334n, 3333n, 3333n]);
  });

  it("works for 100 / 7", () => {
    const parts = splitEvenly(10000n, 7);
    expect(parts.reduce((a, b) => a + b, 0n)).toBe(10000n);
  });
});

describe("splitByShares", () => {
  it("rounds and absorbs remainder in last", () => {
    const parts = splitByShares(10000n, [1n, 1n, 1n]);
    expect(parts.reduce((a, b) => a + b, 0n)).toBe(10000n);
  });

  it("weighted split", () => {
    const parts = splitByShares(10000n, [2n, 1n, 1n]);
    expect(parts[0]).toBe(5000n);
    expect(parts.reduce((a, b) => a + b, 0n)).toBe(10000n);
  });
});

describe("splitByBps", () => {
  it("accepts 33.33/33.33/33.34", () => {
    const parts = splitByBps(10000n, [3333, 3333, 3334]);
    expect(parts.reduce((a, b) => a + b, 0n)).toBe(10000n);
  });

  it("rejects when sum is not 100%", () => {
    expect(() => splitByBps(10000n, [5000, 5000, 100])).toThrow();
  });
});
