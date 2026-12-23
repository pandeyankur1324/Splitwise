/**
 * Money is stored as integer minor units (paise/cents) in bigint columns.
 * Never use JS numbers for math on totals — use bigint, then format for display.
 */

export const MINOR_PER_MAJOR = 100n;

export function toMinor(major: number | string): bigint {
  const s = typeof major === "number" ? major.toFixed(2) : major.trim();
  const neg = s.startsWith("-");
  const abs = neg ? s.slice(1) : s;
  const [whole, frac = ""] = abs.split(".");
  const fracPadded = (frac + "00").slice(0, 2);
  const result = BigInt(whole) * MINOR_PER_MAJOR + BigInt(fracPadded);
  return neg ? -result : result;
}

export function fromMinor(minor: bigint): string {
  const neg = minor < 0n;
  const abs = neg ? -minor : minor;
  const whole = abs / MINOR_PER_MAJOR;
  const frac = abs % MINOR_PER_MAJOR;
  const fracStr = frac.toString().padStart(2, "0");
  return `${neg ? "-" : ""}${whole.toString()}.${fracStr}`;
}

const INR_INT_FORMATTER = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

export function formatMoney(minor: bigint, currency = "INR"): string {
  const major = fromMinor(minor);
  if (currency === "INR") {
    const neg = major.startsWith("-");
    const [whole, frac] = (neg ? major.slice(1) : major).split(".");
    const formatted = `${INR_INT_FORMATTER.format(Number(whole))}.${frac}`;
    return `${neg ? "-" : ""}₹${formatted}`;
  }
  return `${currency} ${major}`;
}

/**
 * Split a total into n shares as evenly as possible, distributing the
 * remainder one minor-unit at a time to the first `remainder` recipients.
 * Guarantees sum(result) === total.
 */
export function splitEvenly(total: bigint, n: number): bigint[] {
  if (n <= 0) throw new Error("splitEvenly needs n > 0");
  const nBig = BigInt(n);
  const base = total / nBig;
  const remainder = Number(total - base * nBig);
  return Array.from({ length: n }, (_, i) =>
    i < remainder ? base + 1n : base
  );
}

/**
 * Split total by weights (shares). Last recipient absorbs any rounding
 * remainder so the sum matches total exactly.
 */
export function splitByShares(total: bigint, shares: bigint[]): bigint[] {
  const sum = shares.reduce((a, b) => a + b, 0n);
  if (sum <= 0n) throw new Error("splitByShares needs positive total shares");
  const result = shares.map((s) => (total * s) / sum);
  const diff = total - result.reduce((a, b) => a + b, 0n);
  if (diff !== 0n) result[result.length - 1] += diff;
  return result;
}

/**
 * Split total by percentages expressed in basis points (percent * 100).
 * E.g. 33.33% -> 3333. The sum of bps must equal 10000.
 */
export function splitByBps(total: bigint, bps: number[]): bigint[] {
  const sum = bps.reduce((a, b) => a + b, 0);
  if (sum !== 10000) {
    throw new Error(`Percentages must sum to 100% (got ${sum / 100}%)`);
  }
  return splitByShares(
    total,
    bps.map((b) => BigInt(b))
  );
}
