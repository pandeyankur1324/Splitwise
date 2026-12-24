import { describe, it, expect } from "vitest";
import { computeBalances, simplifyDebts } from "./balances";

describe("computeBalances", () => {
  it("two-person equal expense", () => {
    const bal = computeBalances(
      ["A", "B"],
      [
        {
          payers: [{ userId: "A", paidMinor: 10000n }],
          splits: [
            { userId: "A", oweMinor: 5000n },
            { userId: "B", oweMinor: 5000n },
          ],
        },
      ],
      []
    );
    expect(sorted(bal)).toEqual([
      { userId: "A", netMinor: 5000n },
      { userId: "B", netMinor: -5000n },
    ]);
  });

  it("settlement zeros out a prior debt", () => {
    const bal = computeBalances(
      ["A", "B"],
      [
        {
          payers: [{ userId: "A", paidMinor: 10000n }],
          splits: [
            { userId: "A", oweMinor: 5000n },
            { userId: "B", oweMinor: 5000n },
          ],
        },
      ],
      [{ fromUserId: "B", toUserId: "A", amountMinor: 5000n }]
    );
    expect(allZero(bal)).toBe(true);
  });

  it("sum of all nets is zero for a closed group", () => {
    const bal = computeBalances(
      ["A", "B", "C"],
      [
        {
          payers: [{ userId: "A", paidMinor: 30000n }],
          splits: [
            { userId: "A", oweMinor: 10000n },
            { userId: "B", oweMinor: 10000n },
            { userId: "C", oweMinor: 10000n },
          ],
        },
      ],
      []
    );
    const total = bal.reduce((a, b) => a + b.netMinor, 0n);
    expect(total).toBe(0n);
  });
});

describe("simplifyDebts", () => {
  it("minimizes payments: A pays B, C pays B", () => {
    const pays = simplifyDebts([
      { userId: "A", netMinor: -5000n },
      { userId: "B", netMinor: 10000n },
      { userId: "C", netMinor: -5000n },
    ]);
    expect(pays).toHaveLength(2);
    const total = pays.reduce((a, b) => a + b.amountMinor, 0n);
    expect(total).toBe(10000n);
    for (const p of pays) expect(p.toUserId).toBe("B");
  });

  it("no payments when all balances are zero", () => {
    const pays = simplifyDebts([
      { userId: "A", netMinor: 0n },
      { userId: "B", netMinor: 0n },
    ]);
    expect(pays).toEqual([]);
  });

  it("3-way imbalance settles with 2 payments, not 3", () => {
    const pays = simplifyDebts([
      { userId: "A", netMinor: 10000n },
      { userId: "B", netMinor: -4000n },
      { userId: "C", netMinor: -6000n },
    ]);
    expect(pays).toHaveLength(2);
  });
});

function sorted(bal: { userId: string; netMinor: bigint }[]) {
  return [...bal].sort((a, b) => a.userId.localeCompare(b.userId));
}

function allZero(bal: { userId: string; netMinor: bigint }[]) {
  return bal.every((b) => b.netMinor === 0n);
}
