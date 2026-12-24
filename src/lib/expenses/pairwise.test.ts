import { describe, expect, it } from "vitest";
import { pairwiseBalances } from "./pairwise";

const ME = "me";

describe("pairwiseBalances", () => {
  it("I pay for three: each friend owes me their share", () => {
    const m = pairwiseBalances(
      ME,
      [
        {
          payers: [{ userId: ME, paidMinor: 20000n }],
          splits: [
            { userId: ME, oweMinor: 6666n },
            { userId: "a", oweMinor: 6667n },
            { userId: "b", oweMinor: 6667n },
          ],
        },
      ],
      []
    );
    expect(m.get("a")).toBe(6667n);
    expect(m.get("b")).toBe(6667n);
    expect(m.has(ME)).toBe(false);
  });

  it("a friend pays: I owe them my share only", () => {
    const m = pairwiseBalances(
      ME,
      [
        {
          payers: [{ userId: "a", paidMinor: 10000n }],
          splits: [
            { userId: ME, oweMinor: 5000n },
            { userId: "a", oweMinor: 5000n },
          ],
        },
      ],
      []
    );
    expect(m.get("a")).toBe(-5000n);
  });

  it("two other people splitting without me does not touch my balances", () => {
    const m = pairwiseBalances(
      ME,
      [
        {
          payers: [{ userId: "a", paidMinor: 10000n }],
          splits: [
            { userId: "a", oweMinor: 5000n },
            { userId: "b", oweMinor: 5000n },
          ],
        },
      ],
      []
    );
    expect(m.size).toBe(0);
  });

  it("expenses net against each other and settlements clear the rest", () => {
    const expenses = [
      {
        payers: [{ userId: ME, paidMinor: 20000n }],
        splits: [
          { userId: ME, oweMinor: 6666n },
          { userId: "a", oweMinor: 6667n },
          { userId: "b", oweMinor: 6667n },
        ],
      },
      {
        payers: [{ userId: "a", paidMinor: 10000n }],
        splits: [
          { userId: ME, oweMinor: 5000n },
          { userId: "a", oweMinor: 5000n },
        ],
      },
    ];
    const before = pairwiseBalances(ME, expenses, []);
    expect(before.get("a")).toBe(1667n);

    const after = pairwiseBalances(ME, expenses, [
      { fromUserId: "a", toUserId: ME, amountMinor: 1667n },
    ]);
    expect(after.get("a")).toBe(0n);

    const iPay = pairwiseBalances(ME, expenses, [
      { fromUserId: ME, toUserId: "b", amountMinor: 100n },
    ]);
    expect(iPay.get("b")).toBe(6767n);
  });

  it("ignores settlements that don't involve me", () => {
    const m = pairwiseBalances(ME, [], [{ fromUserId: "a", toUserId: "b", amountMinor: 500n }]);
    expect(m.size).toBe(0);
  });
});
