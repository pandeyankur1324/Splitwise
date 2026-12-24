import { and, desc, eq, ilike, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  expenses,
  expensePayers,
  expenseSplits,
  settlements,
  users,
  type Expense,
} from "@/db/schema";

export type ExpenseListItem = {
  id: string;
  description: string;
  amountMinor: bigint;
  currency: string;
  occurredAt: Date;
  payerNames: string[];
  participantCount: number;
  createdBy: string;
};

export async function listGroupExpenses(groupId: string, limit = 50, search?: string) {
  const term = search?.trim().slice(0, 100);
  const rows = await db
    .select()
    .from(expenses)
    .where(
      and(
        eq(expenses.groupId, groupId),
        isNull(expenses.deletedAt),
        term
          ? ilike(expenses.description, `%${term.replace(/[\\%_]/g, "\\$&")}%`)
          : undefined
      )
    )
    .orderBy(desc(expenses.occurredAt), desc(expenses.createdAt))
    .limit(limit);

  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);

  const [payerRows, splitRows] = await Promise.all([
    db
      .select({
        expenseId: expensePayers.expenseId,
        userId: expensePayers.userId,
        paidMinor: expensePayers.paidMinor,
        name: users.name,
      })
      .from(expensePayers)
      .innerJoin(users, eq(users.id, expensePayers.userId))
      .where(inArray(expensePayers.expenseId, ids)),
    db
      .select({
        expenseId: expenseSplits.expenseId,
        userId: expenseSplits.userId,
      })
      .from(expenseSplits)
      .where(inArray(expenseSplits.expenseId, ids)),
  ]);

  const payersByExpense = groupBy(payerRows, (r) => r.expenseId);
  const splitsByExpense = groupBy(splitRows, (r) => r.expenseId);

  return rows.map<ExpenseListItem>((e) => ({
    id: e.id,
    description: e.description,
    amountMinor: e.amountMinor,
    currency: e.currency,
    occurredAt: e.occurredAt,
    payerNames: (payersByExpense.get(e.id) ?? []).map((p) => p.name),
    participantCount: (splitsByExpense.get(e.id) ?? []).length,
    createdBy: e.createdBy,
  }));
}

export async function getExpenseFull(expenseId: string) {
  const [expense] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), isNull(expenses.deletedAt)))
    .limit(1);
  if (!expense) return null;

  const [payers, splits] = await Promise.all([
    db
      .select({
        userId: expensePayers.userId,
        paidMinor: expensePayers.paidMinor,
        name: users.name,
      })
      .from(expensePayers)
      .innerJoin(users, eq(users.id, expensePayers.userId))
      .where(eq(expensePayers.expenseId, expenseId)),
    db
      .select({
        userId: expenseSplits.userId,
        oweMinor: expenseSplits.oweMinor,
        inputValue: expenseSplits.inputValue,
        name: users.name,
      })
      .from(expenseSplits)
      .innerJoin(users, eq(users.id, expenseSplits.userId))
      .where(eq(expenseSplits.expenseId, expenseId)),
  ]);

  return { expense, payers, splits };
}

export async function loadGroupLedger(groupId: string) {
  const [expenseRows, settlementRows] = await Promise.all([
    db
      .select({ id: expenses.id })
      .from(expenses)
      .where(and(eq(expenses.groupId, groupId), isNull(expenses.deletedAt))),
    db
      .select({
        fromUserId: settlements.fromUserId,
        toUserId: settlements.toUserId,
        amountMinor: settlements.amountMinor,
      })
      .from(settlements)
      .where(
        and(eq(settlements.groupId, groupId), isNull(settlements.deletedAt))
      ),
  ]);

  if (expenseRows.length === 0) {
    return { expenses: [], settlements: settlementRows };
  }

  const ids = expenseRows.map((r) => r.id);
  const [payerRows, splitRows] = await Promise.all([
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

  const payersByExpense = groupBy(payerRows, (r) => r.expenseId);
  const splitsByExpense = groupBy(splitRows, (r) => r.expenseId);

  const ledgerExpenses = ids.map((id) => ({
    payers: (payersByExpense.get(id) ?? []).map((p) => ({
      userId: p.userId,
      paidMinor: p.paidMinor,
    })),
    splits: (splitsByExpense.get(id) ?? []).map((s) => ({
      userId: s.userId,
      oweMinor: s.oweMinor,
    })),
  }));

  return { expenses: ledgerExpenses, settlements: settlementRows };
}

/* helpers ----------------------------------------------------------- */

function groupBy<T, K>(arr: T[], key: (item: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const item of arr) {
    const k = key(item);
    const list = m.get(k);
    if (list) list.push(item);
    else m.set(k, [item]);
  }
  return m;
}

