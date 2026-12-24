import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  groups,
  groupMembers,
  users,
  invites,
  type Group,
} from "@/db/schema";

export type GroupSummary = {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  simplifyDebts: boolean;
  role: "owner" | "admin" | "member";
  memberCount: number;
};

export async function listGroupsForUser(userId: string): Promise<GroupSummary[]> {
  // Groups the user is an active member of, with member count.
  const rows = await db
    .select({
      id: groups.id,
      name: groups.name,
      description: groups.description,
      currency: groups.currency,
      simplifyDebts: groups.simplifyDebts,
      role: groupMembers.role,
      memberCount: sql<number>`(
        select count(*)::int from ${groupMembers} gm2
        where gm2.group_id = ${groups.id} and gm2.left_at is null
      )`,
    })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .where(
      and(
        eq(groupMembers.userId, userId),
        isNull(groupMembers.leftAt),
        isNull(groups.deletedAt)
      )
    )
    .orderBy(desc(groups.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    currency: r.currency,
    simplifyDebts: r.simplifyDebts,
    role: r.role,
    memberCount: Number(r.memberCount),
  }));
}

export async function getGroup(groupId: string): Promise<Group | null> {
  const [row] = await db
    .select()
    .from(groups)
    .where(and(eq(groups.id, groupId), isNull(groups.deletedAt)))
    .limit(1);
  return row ?? null;
}

export type MemberRow = {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: "owner" | "admin" | "member";
  joinedAt: Date;
};

export async function listGroupMembers(groupId: string): Promise<MemberRow[]> {
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
      role: groupMembers.role,
      joinedAt: groupMembers.joinedAt,
    })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.userId))
    .where(and(eq(groupMembers.groupId, groupId), isNull(groupMembers.leftAt)))
    .orderBy(desc(groupMembers.joinedAt));
  return rows;
}

export async function listMembersForGroups(
  groupIds: string[]
): Promise<Record<string, { userId: string; name: string }[]>> {
  if (groupIds.length === 0) return {};
  const rows = await db
    .select({
      groupId: groupMembers.groupId,
      userId: users.id,
      name: users.name,
    })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.userId))
    .where(
      and(inArray(groupMembers.groupId, groupIds), isNull(groupMembers.leftAt))
    );
  const out: Record<string, { userId: string; name: string }[]> = {};
  for (const r of rows) {
    (out[r.groupId] ??= []).push({ userId: r.userId, name: r.name });
  }
  return out;
}

export async function listGroupInvites(groupId: string) {
  return db
    .select({
      id: invites.id,
      email: invites.email,
      status: invites.status,
      expiresAt: invites.expiresAt,
      createdAt: invites.createdAt,
    })
    .from(invites)
    .where(and(eq(invites.groupId, groupId), eq(invites.status, "pending")))
    .orderBy(desc(invites.createdAt));
}

export async function getInviteByToken(tokenHash: string) {
  const [row] = await db
    .select({
      invite: invites,
      group: groups,
    })
    .from(invites)
    .innerJoin(groups, eq(groups.id, invites.groupId))
    .where(eq(invites.tokenHash, tokenHash))
    .limit(1);
  return row ?? null;
}
