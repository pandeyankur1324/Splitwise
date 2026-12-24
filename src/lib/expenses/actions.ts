"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  expenses,
  expensePayers,
  expenseSplits,
  settlements,
  activityLog,
  groups,
  groupMembers,
} from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import {
  ForbiddenError,
  NotFoundError,
  requireGroupMember,
} from "@/lib/groups/permissions";
import { assertKnownPeople } from "@/lib/people/queries";
import { toMinor } from "@/lib/money";
import { computeSplits, SplitError, type SplitInput } from "./splits";
import { expensePath, requireExpenseAccess } from "./access";
import {
  createExpenseSchema,
  deleteExpenseSchema,
  createSettlementSchema,
  updateExpenseSchema,
  formErrors,
  type ActionState,
} from "@/lib/validation/schemas";

const NON_GROUP_CURRENCY = "INR";

function splitInputsFrom(formData: FormData, userIds: string[]): SplitInput[] {
  return [...new Set(userIds)].map((userId) => ({
    userId,
    value: formData.get(`splitValue:${userId}`)?.toString() ?? null,
  }));
}

function failure(e: unknown): ActionState {
  if (
    e instanceof ForbiddenError ||
    e instanceof NotFoundError ||
    e instanceof SplitError
  ) {
    return { ok: false, error: e.message };
  }
  console.error("[expense.action]", e);
  return { ok: false, error: "Something went wrong. Try again." };
}

function rethrowRedirect(e: unknown): void {
  if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
  // Next marks redirects with a digest like "NEXT_REDIRECT;replace;/path;303;"
  const digest = (e as { digest?: unknown } | null)?.digest;
  if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) throw e;
}

async function assertAllMembers(
  groupId: string,
  userIds: string[]
): Promise<void> {
  const rows = await db
    .select({ userId: groupMembers.userId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), isNull(groupMembers.leftAt)));
  const active = new Set(rows.map((r) => r.userId));
  for (const id of userIds) {
    if (!active.has(id)) throw new NotFoundError("User is not in this group");
  }
}

/** Outside a group the creator must be involved, and at least two people must share the expense. */
function assertPeopleExpense(userId: string, payerId: string, participantIds: string[]): void {
  const everyone = new Set([payerId, ...participantIds]);
  if (!everyone.has(userId)) {
    throw new ForbiddenError("You must be part of the expense you add");
  }
  if (everyone.size < 2) throw new SplitError("Pick at least one other person");
}

async function groupCurrency(groupId: string): Promise<string> {
  const [row] = await db
    .select({ currency: groups.currency })
    .from(groups)
    .where(eq(groups.id, groupId))
    .limit(1);
  if (!row) throw new NotFoundError("Group not found");
  return row.currency;
}

function revalidateMoneyViews(groupId: string | null, friendIds: string[] = []) {
  if (groupId) revalidatePath(`/groups/${groupId}`, "layout");
  revalidatePath("/home");
  revalidatePath("/activity");
  revalidatePath("/friends");
  for (const id of friendIds) revalidatePath(`/friends/${id}`);
}

/* ------------------------------------------------------------------ */
/* Create expense                                                      */
/* ------------------------------------------------------------------ */

export async function createExpenseAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();

    const parsed = createExpenseSchema.safeParse({
      groupId: formData.get("groupId") || undefined,
      description: formData.get("description"),
      amount: formData.get("amount"),
      payerUserId: formData.get("payerUserId"),
      participantUserIds: formData.getAll("participantUserIds").map(String),
      splitType: formData.get("splitType") || undefined,
      occurredAt: formData.get("occurredAt") || undefined,
      notes: formData.get("notes") || undefined,
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const data = parsed.data;
    const everyone = [data.payerUserId, ...data.participantUserIds];
    let currency = NON_GROUP_CURRENCY;
    if (data.groupId) {
      await requireGroupMember(data.groupId, user.id);
      await assertAllMembers(data.groupId, everyone);
      currency = await groupCurrency(data.groupId);
    } else {
      assertPeopleExpense(user.id, data.payerUserId, data.participantUserIds);
      await assertKnownPeople(user.id, everyone);
    }

    const amountMinor = toMinor(data.amount);
    const splits = computeSplits(
      data.splitType,
      amountMinor,
      splitInputsFrom(formData, data.participantUserIds)
    );
    const occurredAt = data.occurredAt ? new Date(data.occurredAt) : new Date();
    const groupId = data.groupId ?? null;

    const expenseId = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(expenses)
        .values({
          groupId,
          description: data.description,
          amountMinor,
          currency,
          splitType: data.splitType,
          occurredAt,
          notes: data.notes ?? null,
          createdBy: user.id,
        })
        .returning({ id: expenses.id });
      if (!created) throw new Error("insert failed");

      await tx.insert(expensePayers).values({
        expenseId: created.id,
        userId: data.payerUserId,
        paidMinor: amountMinor,
      });

      await tx.insert(expenseSplits).values(
        splits.map((s) => ({
          expenseId: created.id,
          userId: s.userId,
          oweMinor: s.oweMinor,
          inputValue: s.inputValue,
        }))
      );

      await tx.insert(activityLog).values({
        kind: "expense.created",
        actorId: user.id,
        groupId,
        expenseId: created.id,
        payload: {
          description: data.description,
          amountMinor: amountMinor.toString(),
          splitType: data.splitType,
          participantCount: splits.length,
        },
      });

      return created.id;
    });

    revalidateMoneyViews(groupId, everyone);
    redirect(groupId ? `/groups/${groupId}` : `/expenses/${expenseId}`);
  } catch (e) {
    rethrowRedirect(e);
    return failure(e);
  }
}

/* ------------------------------------------------------------------ */
/* Update expense                                                      */
/* ------------------------------------------------------------------ */

export async function updateExpenseAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();

    const parsed = updateExpenseSchema.safeParse({
      expenseId: formData.get("expenseId"),
      description: formData.get("description"),
      amount: formData.get("amount"),
      payerUserId: formData.get("payerUserId"),
      participantUserIds: formData.getAll("participantUserIds").map(String),
      splitType: formData.get("splitType") || undefined,
      occurredAt: formData.get("occurredAt") || undefined,
      notes: formData.get("notes") || undefined,
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());
    const data = parsed.data;

    const { expense: existing, groupId, canEdit } = await requireExpenseAccess(
      data.expenseId,
      user.id
    );
    if (!canEdit) {
      throw new ForbiddenError(
        groupId
          ? "Only the expense creator or an admin can edit"
          : "Only the person who added this expense can edit it"
      );
    }

    const everyone = [data.payerUserId, ...data.participantUserIds];
    if (groupId) {
      await assertAllMembers(groupId, everyone);
    } else {
      assertPeopleExpense(user.id, data.payerUserId, data.participantUserIds);
      const [oldPayers, oldSplits] = await Promise.all([
        db.select({ u: expensePayers.userId }).from(expensePayers).where(eq(expensePayers.expenseId, data.expenseId)),
        db.select({ u: expenseSplits.userId }).from(expenseSplits).where(eq(expenseSplits.expenseId, data.expenseId)),
      ]);
      await assertKnownPeople(user.id, everyone, [
        ...oldPayers.map((r) => r.u),
        ...oldSplits.map((r) => r.u),
      ]);
    }

    const amountMinor = toMinor(data.amount);
    const splits = computeSplits(
      data.splitType,
      amountMinor,
      splitInputsFrom(formData, data.participantUserIds)
    );
    const occurredAt = data.occurredAt ? new Date(data.occurredAt) : existing.occurredAt;

    await db.transaction(async (tx) => {
      await tx
        .update(expenses)
        .set({
          description: data.description,
          amountMinor,
          splitType: data.splitType,
          notes: data.notes ?? null,
          occurredAt,
          updatedAt: new Date(),
        })
        .where(eq(expenses.id, data.expenseId));

      await tx.delete(expensePayers).where(eq(expensePayers.expenseId, data.expenseId));
      await tx.delete(expenseSplits).where(eq(expenseSplits.expenseId, data.expenseId));
      await tx.insert(expensePayers).values({
        expenseId: data.expenseId,
        userId: data.payerUserId,
        paidMinor: amountMinor,
      });
      await tx.insert(expenseSplits).values(
        splits.map((s) => ({
          expenseId: data.expenseId,
          userId: s.userId,
          oweMinor: s.oweMinor,
          inputValue: s.inputValue,
        }))
      );

      await tx.insert(activityLog).values({
        kind: "expense.updated",
        actorId: user.id,
        groupId,
        expenseId: data.expenseId,
        payload: {
          before: {
            description: existing.description,
            amountMinor: existing.amountMinor.toString(),
          },
          after: {
            description: data.description,
            amountMinor: amountMinor.toString(),
            splitType: data.splitType,
            participantCount: splits.length,
          },
        },
      });
    });

    revalidateMoneyViews(groupId, everyone);
    revalidatePath(expensePath(data.expenseId, groupId));
    redirect(expensePath(data.expenseId, groupId));
  } catch (e) {
    rethrowRedirect(e);
    return failure(e);
  }
}

/* ------------------------------------------------------------------ */
/* Delete expense (soft delete)                                        */
/* ------------------------------------------------------------------ */

export async function deleteExpenseAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = deleteExpenseSchema.safeParse({
      expenseId: formData.get("expenseId"),
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const { groupId, canEdit } = await requireExpenseAccess(
      parsed.data.expenseId,
      user.id
    );
    if (!canEdit) {
      throw new ForbiddenError(
        groupId
          ? "Only the expense creator or an admin can delete"
          : "Only the person who added this expense can delete it"
      );
    }

    await db.transaction(async (tx) => {
      await tx
        .update(expenses)
        .set({ deletedAt: new Date() })
        .where(eq(expenses.id, parsed.data.expenseId));
      await tx.insert(activityLog).values({
        kind: "expense.deleted",
        actorId: user.id,
        groupId,
        expenseId: parsed.data.expenseId,
      });
    });

    revalidateMoneyViews(groupId);
    redirect(groupId ? `/groups/${groupId}` : "/friends");
  } catch (e) {
    rethrowRedirect(e);
    return failure(e);
  }
}

/* ------------------------------------------------------------------ */
/* Create settlement                                                   */
/* ------------------------------------------------------------------ */

export async function createSettlementAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = createSettlementSchema.safeParse({
      groupId: formData.get("groupId") || undefined,
      fromUserId: formData.get("fromUserId"),
      toUserId: formData.get("toUserId"),
      amount: formData.get("amount"),
      notes: formData.get("notes") || undefined,
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const data = parsed.data;
    if (data.fromUserId === data.toUserId) {
      return { ok: false, error: "Payer and receiver can't be the same person" };
    }

    let currency = NON_GROUP_CURRENCY;
    if (data.groupId) {
      await requireGroupMember(data.groupId, user.id);
      await assertAllMembers(data.groupId, [data.fromUserId, data.toUserId]);
      currency = await groupCurrency(data.groupId);
    } else {
      if (user.id !== data.fromUserId && user.id !== data.toUserId) {
        throw new ForbiddenError("You can only record payments you're part of");
      }
      await assertKnownPeople(user.id, [data.fromUserId, data.toUserId]);
    }

    const amountMinor = toMinor(data.amount);
    const groupId = data.groupId ?? null;

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(settlements)
        .values({
          groupId,
          fromUserId: data.fromUserId,
          toUserId: data.toUserId,
          amountMinor,
          currency,
          notes: data.notes ?? null,
          createdBy: user.id,
        })
        .returning({ id: settlements.id });
      if (!created) throw new Error("settlement insert failed");

      await tx.insert(activityLog).values({
        kind: "settlement.created",
        actorId: user.id,
        groupId,
        settlementId: created.id,
        targetUserId: data.toUserId,
        payload: {
          amountMinor: amountMinor.toString(),
          fromUserId: data.fromUserId,
          toUserId: data.toUserId,
        },
      });
    });

    revalidateMoneyViews(groupId, [data.fromUserId, data.toUserId]);
    return { ok: true, message: "Settled" };
  } catch (e) {
    return failure(e);
  }
}
