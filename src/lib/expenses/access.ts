import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { expensePayers, expenseSplits, expenses, type Expense } from "@/db/schema";
import { getUserRole, NotFoundError } from "@/lib/groups/permissions";

export type ExpenseAccess = {
  expense: Expense;
  groupId: string | null;
  /** Creator, or (group expenses) an admin/owner. Can edit/delete. */
  canEdit: boolean;
  /** Can remove other people's comments. */
  canModerate: boolean;
};

/**
 * Group expense: visible to active group members; editable by the creator or an admin.
 * Non-group expense: visible to the creator, payers and split participants; editable by the creator.
 * Returns null when the expense doesn't exist or the user may not see it.
 */
export async function getExpenseAccess(
  expenseId: string,
  userId: string
): Promise<ExpenseAccess | null> {
  const [expense] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), isNull(expenses.deletedAt)))
    .limit(1);
  if (!expense) return null;

  if (expense.groupId) {
    const role = await getUserRole(expense.groupId, userId);
    if (!role) return null;
    const admin = role !== "member";
    return {
      expense,
      groupId: expense.groupId,
      canEdit: expense.createdBy === userId || admin,
      canModerate: admin,
    };
  }

  let involved = expense.createdBy === userId;
  if (!involved) {
    const [payer] = await db
      .select({ u: expensePayers.userId })
      .from(expensePayers)
      .where(and(eq(expensePayers.expenseId, expenseId), eq(expensePayers.userId, userId)))
      .limit(1);
    involved = !!payer;
  }
  if (!involved) {
    const [split] = await db
      .select({ u: expenseSplits.userId })
      .from(expenseSplits)
      .where(and(eq(expenseSplits.expenseId, expenseId), eq(expenseSplits.userId, userId)))
      .limit(1);
    involved = !!split;
  }
  if (!involved) return null;

  return {
    expense,
    groupId: null,
    canEdit: expense.createdBy === userId,
    canModerate: false,
  };
}

export async function requireExpenseAccess(
  expenseId: string,
  userId: string
): Promise<ExpenseAccess> {
  const access = await getExpenseAccess(expenseId, userId);
  if (!access) throw new NotFoundError("Expense not found");
  return access;
}

export function expensePath(expenseId: string, groupId: string | null): string {
  return groupId ? `/groups/${groupId}/expenses/${expenseId}` : `/expenses/${expenseId}`;
}
