import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { groupMembers } from "@/db/schema";

export type Role = "owner" | "admin" | "member";

export async function getUserRole(
  groupId: string,
  userId: string
): Promise<Role | null> {
  const [row] = await db
    .select({ role: groupMembers.role })
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.userId, userId),
        isNull(groupMembers.leftAt)
      )
    )
    .limit(1);
  return row?.role ?? null;
}

export class ForbiddenError extends Error {
  constructor(message = "Not allowed") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "Not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

export async function requireGroupMember(
  groupId: string,
  userId: string
): Promise<Role> {
  const role = await getUserRole(groupId, userId);
  if (!role) throw new NotFoundError("Group not found");
  return role;
}

export async function requireGroupAdmin(
  groupId: string,
  userId: string
): Promise<Role> {
  const role = await getUserRole(groupId, userId);
  if (!role) throw new NotFoundError("Group not found");
  if (role === "member") {
    throw new ForbiddenError("Only admins and owners can do that");
  }
  return role;
}

export async function requireGroupOwner(
  groupId: string,
  userId: string
): Promise<void> {
  const role = await getUserRole(groupId, userId);
  if (!role) throw new NotFoundError("Group not found");
  if (role !== "owner") {
    throw new ForbiddenError("Only the group owner can do that");
  }
}
