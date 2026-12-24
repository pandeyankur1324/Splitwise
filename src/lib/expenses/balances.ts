/**
 * Balance engine.
 *
 *  net[user] = sum(paid_minor across expenses)
 *            - sum(owe_minor across expense_splits)
 *            + sum(settlement amount when user is fromUser)   // debt settled
 *            - sum(settlement amount when user is toUser)     // received
 *
 *  net > 0  => user is owed |net|
 *  net < 0  => user owes |net|
 */

export type UserBalance = {
  userId: string;
  netMinor: bigint;
};

export type Payment = {
  fromUserId: string;
  toUserId: string;
  amountMinor: bigint;
};

export type ExpenseLike = {
  payers: { userId: string; paidMinor: bigint }[];
  splits: { userId: string; oweMinor: bigint }[];
};

export type SettlementLike = {
  fromUserId: string;
  toUserId: string;
  amountMinor: bigint;
};

export function computeBalances(
  participants: string[],
  expenses: ExpenseLike[],
  settlements: SettlementLike[]
): UserBalance[] {
  const net = new Map<string, bigint>();
  for (const id of participants) net.set(id, 0n);

  for (const e of expenses) {
    for (const p of e.payers) {
      net.set(p.userId, (net.get(p.userId) ?? 0n) + p.paidMinor);
    }
    for (const s of e.splits) {
      net.set(s.userId, (net.get(s.userId) ?? 0n) - s.oweMinor);
    }
  }
  for (const st of settlements) {
    net.set(st.fromUserId, (net.get(st.fromUserId) ?? 0n) + st.amountMinor);
    net.set(st.toUserId, (net.get(st.toUserId) ?? 0n) - st.amountMinor);
  }

  return [...net.entries()].map(([userId, netMinor]) => ({ userId, netMinor }));
}

/**
 * Greedy debt simplification. Minimizes number of payments to settle the
 * group. Classic Splitwise "Simplify Debts" algorithm.
 */
export function simplifyDebts(balances: UserBalance[]): Payment[] {
  // Sum must be zero in a valid group; tolerate tiny rounding error by
  // sorting into creditors and debtors.
  const creditors = balances
    .filter((b) => b.netMinor > 0n)
    .map((b) => ({ ...b }))
    .sort((a, b) => (a.netMinor > b.netMinor ? -1 : 1));
  const debtors = balances
    .filter((b) => b.netMinor < 0n)
    .map((b) => ({ userId: b.userId, netMinor: -b.netMinor })) // positive
    .sort((a, b) => (a.netMinor > b.netMinor ? -1 : 1));

  const payments: Payment[] = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci]!;
    const d = debtors[di]!;
    const amount = c.netMinor < d.netMinor ? c.netMinor : d.netMinor;
    if (amount > 0n) {
      payments.push({
        fromUserId: d.userId,
        toUserId: c.userId,
        amountMinor: amount,
      });
      c.netMinor -= amount;
      d.netMinor -= amount;
    }
    if (c.netMinor === 0n) ci += 1;
    if (d.netMinor === 0n) di += 1;
  }
  return payments;
}
