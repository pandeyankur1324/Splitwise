"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { activityLog, comments, expenses } from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import {
  ForbiddenError,
  NotFoundError,
  requireGroupMember,
} from "@/lib/groups/permissions";
import {
  commentSchema,
  deleteCommentSchema,
  formErrors,
  type ActionState,
} from "@/lib/validation/schemas";

function failure(e: unknown): ActionState {
  if (e instanceof ForbiddenError || e instanceof NotFoundError) {
    return { ok: false, error: e.message };
  }
  console.error("[comment.action]", e);
  return { ok: false, error: "Something went wrong. Try again." };
}

export async function addCommentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = commentSchema.safeParse({
      expenseId: formData.get("expenseId"),
      body: formData.get("body"),
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const [expense] = await db
      .select({ id: expenses.id, groupId: expenses.groupId })
      .from(expenses)
      .where(and(eq(expenses.id, parsed.data.expenseId), isNull(expenses.deletedAt)))
      .limit(1);
    if (!expense || !expense.groupId) throw new NotFoundError("Expense not found");
    await requireGroupMember(expense.groupId, user.id);

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(comments)
        .values({
          expenseId: expense.id,
          userId: user.id,
          body: parsed.data.body,
        })
        .returning({ id: comments.id });
      if (!created) throw new Error("comment insert failed");
      await tx.insert(activityLog).values({
        kind: "comment.created",
        actorId: user.id,
        groupId: expense.groupId,
        expenseId: expense.id,
        commentId: created.id,
      });
    });

    revalidatePath(`/groups/${expense.groupId}/expenses/${expense.id}`);
    revalidatePath("/activity");
    return { ok: true, message: "Posted" };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteCommentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = deleteCommentSchema.safeParse({
      commentId: formData.get("commentId"),
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const [row] = await db
      .select({
        id: comments.id,
        userId: comments.userId,
        expenseId: comments.expenseId,
        groupId: expenses.groupId,
      })
      .from(comments)
      .innerJoin(expenses, eq(expenses.id, comments.expenseId))
      .where(and(eq(comments.id, parsed.data.commentId), isNull(comments.deletedAt)))
      .limit(1);
    if (!row || !row.groupId) throw new NotFoundError("Comment not found");

    const role = await requireGroupMember(row.groupId, user.id);
    if (row.userId !== user.id && role === "member") {
      throw new ForbiddenError("You can only delete your own comments");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(comments)
        .set({ deletedAt: new Date() })
        .where(eq(comments.id, row.id));
      await tx.insert(activityLog).values({
        kind: "comment.deleted",
        actorId: user.id,
        groupId: row.groupId,
        expenseId: row.expenseId,
        commentId: row.id,
      });
    });

    revalidatePath(`/groups/${row.groupId}/expenses/${row.expenseId}`);
    revalidatePath("/activity");
    return { ok: true, message: "Deleted" };
  } catch (e) {
    return failure(e);
  }
}
