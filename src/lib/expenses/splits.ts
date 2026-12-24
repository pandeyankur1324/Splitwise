import { fromMinor, splitByShares, splitEvenly, toMinor } from "@/lib/money";

export const SPLIT_TYPES = ["equal", "exact", "percent", "share"] as const;
export type SplitType = (typeof SPLIT_TYPES)[number];

export type SplitInput = { userId: string; value?: string | null };
export type SplitResult = {
  userId: string;
  oweMinor: bigint;
  /** exact: minor units, percent: basis points, shares: share count, equal: null */
  inputValue: bigint | null;
};

/** Thrown for bad user input; the message is safe to show. */
export class SplitError extends Error {}

const DECIMAL_2 = /^\d+(\.\d{1,2})?$/;
const INTEGER = /^\d+$/;

export function computeSplits(
  type: SplitType,
  totalMinor: bigint,
  inputs: SplitInput[]
): SplitResult[] {
  const seen = new Set<string>();
  const people = inputs.filter((i) => !seen.has(i.userId) && !!seen.add(i.userId));
  if (people.length === 0) throw new SplitError("Pick at least one person");

  if (type === "equal") {
    const owe = splitEvenly(totalMinor, people.length);
    return people.map((p, i) => ({ userId: p.userId, oweMinor: owe[i]!, inputValue: null }));
  }

  const values = people.map((p) => (p.value ?? "").trim());

  if (type === "exact") {
    const minor = values.map((v) => {
      if (!DECIMAL_2.test(v)) throw new SplitError("Enter an amount for everyone (e.g. 120 or 120.50)");
      return toMinor(v);
    });
    const sum = minor.reduce((a, b) => a + b, 0n);
    if (sum !== totalMinor) {
      const diff = totalMinor - sum;
      throw new SplitError(
        `Amounts add up to ${fromMinor(sum)} but the total is ${fromMinor(totalMinor)} ` +
          `(${diff > 0n ? "short" : "over"} by ${fromMinor(diff > 0n ? diff : -diff)})`
      );
    }
    return people.map((p, i) => ({ userId: p.userId, oweMinor: minor[i]!, inputValue: minor[i]! }));
  }

  if (type === "percent") {
    const bps = values.map((v) => {
      if (!DECIMAL_2.test(v)) throw new SplitError("Enter a percentage for everyone");
      return toMinor(v); // percent with 2 decimals == basis points
    });
    const sum = bps.reduce((a, b) => a + b, 0n);
    if (sum !== 10000n) {
      throw new SplitError(`Percentages add up to ${fromMinor(sum)}%, they must total 100%`);
    }
    return weighted(people, totalMinor, bps);
  }

  const shares = values.map((v) => {
    if (!INTEGER.test(v)) throw new SplitError("Enter whole-number shares for everyone");
    return BigInt(v);
  });
  if (shares.every((s) => s === 0n)) throw new SplitError("At least one person needs a share");
  return weighted(people, totalMinor, shares);
}

// People with a zero weight owe nothing; rounding leftovers go to someone who owes.
function weighted(people: SplitInput[], total: bigint, weights: bigint[]): SplitResult[] {
  const active = weights.map((w, i) => (w > 0n ? i : -1)).filter((i) => i >= 0);
  const owe = splitByShares(total, active.map((i) => weights[i]!));
  const out = people.map((p, i) => ({ userId: p.userId, oweMinor: 0n, inputValue: weights[i]! }));
  active.forEach((idx, k) => {
    out[idx]!.oweMinor = owe[k]!;
  });
  return out;
}
