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
import { toMinor } from "@/lib/money";
import { computeSplits, SplitError, type SplitInput } from "./splits";
import {
  createExpenseSchema,
  deleteExpenseSchema,
  createSettlementSchema,
  updateExpenseSchema,
  formErrors,
  type ActionState,
} from "@/lib/validation/schemas";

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

async function assertAllMembers(
  groupId: string,
  userIds: string[]
): Promise<void> {
  const rows = await db
    .select({ userId: groupMembers.userId })
    .from(groupMembers)
    .where(eq(groupMembers.groupId, groupId));
  const active = new Set(rows.map((r) => r.userId));
  for (const id of userIds) {
    if (!active.has(id)) throw new NotFoundError("User is not in this group");
  }
}

/* ------------------------------------------------------------------ */
/* Create expense (equal split, one payer)                             */
/* ------------------------------------------------------------------ */

export async function createExpenseAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();

    const participantUserIds = formData.getAll("participantUserIds").map(String);

    const parsed = createExpenseSchema.safeParse({
      groupId: formData.get("groupId"),
      description: formData.get("description"),
      amount: formData.get("amount"),
      payerUserId: formData.get("payerUserId"),
      participantUserIds,
      splitType: formData.get("splitType") || undefined,
      occurredAt: formData.get("occurredAt") || undefined,
      notes: formData.get("notes") || undefined,
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const data = parsed.data;
    await requireGroupMember(data.groupId, user.id);
    await assertAllMembers(data.groupId, [
      data.payerUserId,
      ...data.participantUserIds,
    ]);

    const [groupRow] = await db
      .select({ currency: groups.currency })
      .from(groups)
      .where(eq(groups.id, data.groupId))
      .limit(1);
    if (!groupRow) throw new NotFoundError("Group not found");

    const amountMinor = toMinor(data.amount);
    const splits = computeSplits(
      data.splitType,
      amountMinor,
      splitInputsFrom(formData, data.participantUserIds)
    );

    const occurredAt = data.occurredAt
      ? new Date(data.occurredAt)
      : new Date();

    const expenseId = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(expenses)
        .values({
          groupId: data.groupId,
          description: data.description,
          amountMinor,
          currency: groupRow.currency,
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
        groupId: data.groupId,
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

    revalidatePath(`/groups/${data.groupId}`);
    revalidatePath(`/groups/${data.groupId}/balances`);
    revalidatePath("/home");
    revalidatePath("/activity");
    redirect(`/groups/${data.groupId}`);
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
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

    const [existing] = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, data.expenseId), isNull(expenses.deletedAt)))
      .limit(1);
    if (!existing || !existing.groupId) throw new NotFoundError("Expense not found");
    const groupId = existing.groupId;

    const role = await requireGroupMember(groupId, user.id);
    if (existing.createdBy !== user.id && role === "member") {
      throw new ForbiddenError("Only the expense creator or an admin can edit");
    }
    await assertAllMembers(groupId, [data.payerUserId, ...data.participantUserIds]);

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

    revalidatePath(`/groups/${groupId}`, "layout");
    revalidatePath("/home");
    revalidatePath("/activity");
    redirect(`/groups/${groupId}/expenses/${data.expenseId}`);
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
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

    const [row] = await db
      .select({
        id: expenses.id,
        groupId: expenses.groupId,
        createdBy: expenses.createdBy,
      })
      .from(expenses)
      .where(eq(expenses.id, parsed.data.expenseId))
      .limit(1);
    if (!row || !row.groupId) throw new NotFoundError("Expense not found");

    const role = await requireGroupMember(row.groupId, user.id);
    const canDelete = row.createdBy === user.id || role !== "member";
    if (!canDelete) {
      throw new ForbiddenError("Only the expense creator or an admin can delete");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(expenses)
        .set({ deletedAt: new Date() })
        .where(eq(expenses.id, parsed.data.expenseId));
      await tx.insert(activityLog).values({
        kind: "expense.deleted",
        actorId: user.id,
        groupId: row.groupId,
        expenseId: parsed.data.expenseId,
      });
    });

    revalidatePath(`/groups/${row.groupId}`, "layout");
    revalidatePath("/home");
    revalidatePath("/activity");
    redirect(`/groups/${row.groupId}`);
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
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
      groupId: formData.get("groupId"),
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

    await requireGroupMember(data.groupId, user.id);
    await assertAllMembers(data.groupId, [data.fromUserId, data.toUserId]);

    const [groupRow] = await db
      .select({ currency: groups.currency })
      .from(groups)
      .where(eq(groups.id, data.groupId))
      .limit(1);
    if (!groupRow) throw new NotFoundError("Group not found");

    const amountMinor = toMinor(data.amount);

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(settlements)
        .values({
          groupId: data.groupId,
          fromUserId: data.fromUserId,
          toUserId: data.toUserId,
          amountMinor,
          currency: groupRow.currency,
          notes: data.notes ?? null,
          createdBy: user.id,
        })
        .returning({ id: settlements.id });
      if (!created) throw new Error("settlement insert failed");

      await tx.insert(activityLog).values({
        kind: "settlement.created",
        actorId: user.id,
        groupId: data.groupId,
        settlementId: created.id,
        targetUserId: data.toUserId,
        payload: {
          amountMinor: amountMinor.toString(),
          fromUserId: data.fromUserId,
          toUserId: data.toUserId,
        },
      });
    });

    revalidatePath(`/groups/${data.groupId}`);
    revalidatePath(`/groups/${data.groupId}/balances`);
    revalidatePath("/home");
    return { ok: true, message: "Settled" };
  } catch (e) {
    return failure(e);
  }
}
