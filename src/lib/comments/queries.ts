import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { comments, users } from "@/db/schema";

export type CommentItem = {
  id: string;
  userId: string;
  authorName: string;
  body: string;
  createdAt: Date;
};

export async function listExpenseComments(expenseId: string): Promise<CommentItem[]> {
  return db
    .select({
      id: comments.id,
      userId: comments.userId,
      authorName: users.name,
      body: comments.body,
      createdAt: comments.createdAt,
    })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .where(and(eq(comments.expenseId, expenseId), isNull(comments.deletedAt)))
    .orderBy(asc(comments.createdAt));
}
