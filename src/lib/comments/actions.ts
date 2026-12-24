"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { activityLog, comments } from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import { ForbiddenError, NotFoundError } from "@/lib/groups/permissions";
import { expensePath, requireExpenseAccess } from "@/lib/expenses/access";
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

    const { expense, groupId } = await requireExpenseAccess(
      parsed.data.expenseId,
      user.id
    );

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
        groupId,
        expenseId: expense.id,
        commentId: created.id,
      });
    });

    revalidatePath(expensePath(expense.id, groupId));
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
      })
      .from(comments)
      .where(and(eq(comments.id, parsed.data.commentId), isNull(comments.deletedAt)))
      .limit(1);
    if (!row || !row.expenseId) throw new NotFoundError("Comment not found");

    const { groupId, canModerate } = await requireExpenseAccess(row.expenseId, user.id);
    if (row.userId !== user.id && !canModerate) {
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
        groupId,
        expenseId: row.expenseId,
        commentId: row.id,
      });
    });

    revalidatePath(expensePath(row.expenseId, groupId));
    revalidatePath("/activity");
    return { ok: true, message: "Deleted" };
  } catch (e) {
    return failure(e);
  }
}
