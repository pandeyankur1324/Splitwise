/**
 * Pairwise balances for expenses that don't belong to a group.
 *
 * For every expense, each person who owes a share owes it to the payer(s).
 * With several payers a debtor's share is split in proportion to what each
 * payer put in (floor division, so multi-payer rounding can drift by a paisa;
 * the UI only creates single-payer expenses, where it is exact).
 *
 * Result: map of otherUserId -> amount. Positive means they owe `me`.
 */

export type PairExpense = {
  payers: { userId: string; paidMinor: bigint }[];
  splits: { userId: string; oweMinor: bigint }[];
};

export type PairSettlement = {
  fromUserId: string;
  toUserId: string;
  amountMinor: bigint;
};

export function pairwiseBalances(
  me: string,
  expenses: PairExpense[],
  settlements: PairSettlement[]
): Map<string, bigint> {
  const out = new Map<string, bigint>();
  const add = (u: string, d: bigint) => out.set(u, (out.get(u) ?? 0n) + d);

  for (const e of expenses) {
    const totalPaid = e.payers.reduce((a, p) => a + p.paidMinor, 0n);
    if (totalPaid <= 0n) continue;

    const myOwe = e.splits.find((s) => s.userId === me)?.oweMinor ?? 0n;
    const myPaid = e.payers.find((p) => p.userId === me)?.paidMinor ?? 0n;

    if (myOwe > 0n) {
      for (const p of e.payers) {
        if (p.userId !== me) add(p.userId, -((myOwe * p.paidMinor) / totalPaid));
      }
    }
    if (myPaid > 0n) {
      for (const s of e.splits) {
        if (s.userId !== me) add(s.userId, (s.oweMinor * myPaid) / totalPaid);
      }
    }
  }

  for (const st of settlements) {
    if (st.fromUserId === me) add(st.toUserId, st.amountMinor);
    else if (st.toUserId === me) add(st.fromUserId, -st.amountMinor);
  }

  return out;
}
