import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import { activityLog, expenses, groupMembers, groups, users } from "@/db/schema";

export type ActivityItem = {
  id: string;
  kind: (typeof activityLog.$inferSelect)["kind"];
  createdAt: Date;
  groupId: string | null;
  groupName: string | null;
  actorName: string | null;
  targetName: string | null;
  expenseId: string | null;
  expenseDescription: string | null;
  payload: Record<string, unknown>;
};

export async function listActivityForUser(
  userId: string,
  limit = 50
): Promise<ActivityItem[]> {
  const memberships = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(and(eq(groupMembers.userId, userId), isNull(groupMembers.leftAt)));
  const groupIds = memberships.map((m) => m.groupId);
  if (groupIds.length === 0) return [];

  const target = alias(users, "target");
  const rows = await db
    .select({
      id: activityLog.id,
      kind: activityLog.kind,
      createdAt: activityLog.createdAt,
      groupId: activityLog.groupId,
      groupName: groups.name,
      actorName: users.name,
      targetName: target.name,
      expenseId: activityLog.expenseId,
      expenseDescription: expenses.description,
      payload: activityLog.payload,
    })
    .from(activityLog)
    .leftJoin(groups, eq(groups.id, activityLog.groupId))
    .leftJoin(users, eq(users.id, activityLog.actorId))
    .leftJoin(target, eq(target.id, activityLog.targetUserId))
    .leftJoin(expenses, eq(expenses.id, activityLog.expenseId))
    .where(inArray(activityLog.groupId, groupIds))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    payload: (r.payload ?? {}) as Record<string, unknown>,
  }));
}
