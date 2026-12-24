import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { expensePayers, expenseSplits, expenses, settlements, users } from "@/db/schema";
import { listFriends } from "@/lib/people/queries";
import { pairwiseBalances, type PairExpense, type PairSettlement } from "./pairwise";

type LedgerExpense = PairExpense & {
  id: string;
  description: string;
  amountMinor: bigint;
  currency: string;
  occurredAt: Date;
};
type LedgerSettlement = PairSettlement & { id: string; occurredAt: Date };

/** Every non-group expense and settlement the user is part of. */
export async function loadNonGroupLedger(userId: string): Promise<{
  expenses: LedgerExpense[];
  settlements: LedgerSettlement[];
}> {
  const paid = db
    .select({ id: expensePayers.expenseId })
    .from(expensePayers)
    .where(eq(expensePayers.userId, userId));
  const owed = db
    .select({ id: expenseSplits.expenseId })
    .from(expenseSplits)
    .where(eq(expenseSplits.userId, userId));

  const [expenseRows, settlementRows] = await Promise.all([
    db
      .select()
      .from(expenses)
      .where(
        and(
          isNull(expenses.groupId),
          isNull(expenses.deletedAt),
          or(
            eq(expenses.createdBy, userId),
            inArray(expenses.id, paid),
            inArray(expenses.id, owed)
          )
        )
      )
      .orderBy(desc(expenses.occurredAt), desc(expenses.createdAt)),
    db
      .select({
        id: settlements.id,
        fromUserId: settlements.fromUserId,
        toUserId: settlements.toUserId,
        amountMinor: settlements.amountMinor,
        occurredAt: settlements.occurredAt,
      })
      .from(settlements)
      .where(
        and(
          isNull(settlements.groupId),
          isNull(settlements.deletedAt),
          or(eq(settlements.fromUserId, userId), eq(settlements.toUserId, userId))
        )
      )
      .orderBy(desc(settlements.occurredAt)),
  ]);

  const ids = expenseRows.map((e) => e.id);
  const [payerRows, splitRows] =
    ids.length === 0
      ? [[], []]
      : await Promise.all([
          db
            .select({
              expenseId: expensePayers.expenseId,
              userId: expensePayers.userId,
              paidMinor: expensePayers.paidMinor,
            })
            .from(expensePayers)
            .where(inArray(expensePayers.expenseId, ids)),
          db
            .select({
              expenseId: expenseSplits.expenseId,
              userId: expenseSplits.userId,
              oweMinor: expenseSplits.oweMinor,
            })
            .from(expenseSplits)
            .where(inArray(expenseSplits.expenseId, ids)),
        ]);

  return {
    expenses: expenseRows.map((e) => ({
      id: e.id,
      description: e.description,
      amountMinor: e.amountMinor,
      currency: e.currency,
      occurredAt: e.occurredAt,
      payers: payerRows
        .filter((p) => p.expenseId === e.id)
        .map((p) => ({ userId: p.userId, paidMinor: p.paidMinor })),
      splits: splitRows
        .filter((s) => s.expenseId === e.id)
        .map((s) => ({ userId: s.userId, oweMinor: s.oweMinor })),
    })),
    settlements: settlementRows,
  };
}

export type FriendBalance = {
  userId: string;
  name: string;
  /** Positive: they owe you. Negative: you owe them. */
  netMinor: bigint;
};

/** Balances with everyone you have non-group history with, plus all your friends (at zero). */
export async function getFriendBalances(userId: string): Promise<FriendBalance[]> {
  const [ledger, friends] = await Promise.all([
    loadNonGroupLedger(userId),
    listFriends(userId),
  ]);
  const net = pairwiseBalances(userId, ledger.expenses, ledger.settlements);

  const names = new Map(friends.map((f) => [f.userId, f.name]));
  const missing = [...net.keys()].filter((id) => !names.has(id));
  if (missing.length > 0) {
    const rows = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(inArray(users.id, missing));
    for (const r of rows) names.set(r.id, r.name);
  }

  const ids = new Set([...names.keys(), ...net.keys()]);
  return [...ids]
    .map((id) => ({
      userId: id,
      name: names.get(id) ?? "Former user",
      netMinor: net.get(id) ?? 0n,
    }))
    .sort((a, b) => {
      const za = a.netMinor === 0n ? 1 : 0;
      const zb = b.netMinor === 0n ? 1 : 0;
      if (za !== zb) return za - zb;
      const abs = (n: bigint) => (n < 0n ? -n : n);
      if (abs(a.netMinor) !== abs(b.netMinor)) return abs(a.netMinor) > abs(b.netMinor) ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export type FriendLedgerItem =
  | {
      kind: "expense";
      id: string;
      description: string;
      amountMinor: bigint;
      currency: string;
      occurredAt: Date;
      /** Effect on what they owe you: positive = they owe you more. */
      effectMinor: bigint;
    }
  | {
      kind: "settlement";
      id: string;
      occurredAt: Date;
      fromMe: boolean;
      amountMinor: bigint;
    };

export async function getFriendLedger(
  userId: string,
  otherId: string
): Promise<{ netMinor: bigint; items: FriendLedgerItem[] }> {
  const ledger = await loadNonGroupLedger(userId);

  const items: FriendLedgerItem[] = [];
  const sharedExpenses: LedgerExpense[] = [];
  for (const e of ledger.expenses) {
    const effect = pairwiseBalances(userId, [e], []).get(otherId);
    if (effect === undefined) continue;
    sharedExpenses.push(e);
    items.push({
      kind: "expense",
      id: e.id,
      description: e.description,
      amountMinor: e.amountMinor,
      currency: e.currency,
      occurredAt: e.occurredAt,
      effectMinor: effect,
    });
  }

  const sharedSettlements = ledger.settlements.filter(
    (s) =>
      (s.fromUserId === userId && s.toUserId === otherId) ||
      (s.fromUserId === otherId && s.toUserId === userId)
  );
  for (const s of sharedSettlements) {
    items.push({
      kind: "settlement",
      id: s.id,
      occurredAt: s.occurredAt,
      fromMe: s.fromUserId === userId,
      amountMinor: s.amountMinor,
    });
  }

  const netMinor =
    pairwiseBalances(userId, sharedExpenses, sharedSettlements).get(otherId) ?? 0n;
  items.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  return { netMinor, items };
}
