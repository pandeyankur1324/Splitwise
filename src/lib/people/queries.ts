import { and, asc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { db } from "@/db/client";
import { friendships, groupMembers, users } from "@/db/schema";
import { NotFoundError } from "@/lib/groups/permissions";

export type Person = { userId: string; name: string };
export type Friend = Person & { email: string };

export async function listFriends(userId: string): Promise<Friend[]> {
  const rows = await db
    .select({ a: friendships.userAId, b: friendships.userBId })
    .from(friendships)
    .where(or(eq(friendships.userAId, userId), eq(friendships.userBId, userId)));
  const otherIds = rows.map((r) => (r.a === userId ? r.b : r.a));
  if (otherIds.length === 0) return [];
  return db
    .select({ userId: users.id, name: users.name, email: users.email })
    .from(users)
    .where(inArray(users.id, otherIds))
    .orderBy(asc(users.name));
}

/** Everyone the user may put in an expense: friends plus people they share a group with. */
export async function listPeople(userId: string): Promise<Person[]> {
  const [friends, myGroups] = await Promise.all([
    listFriends(userId),
    db
      .select({ groupId: groupMembers.groupId })
      .from(groupMembers)
      .where(and(eq(groupMembers.userId, userId), isNull(groupMembers.leftAt))),
  ]);

  const byId = new Map<string, Person>(friends.map((f) => [f.userId, { userId: f.userId, name: f.name }]));

  const groupIds = myGroups.map((g) => g.groupId);
  if (groupIds.length > 0) {
    const mates = await db
      .selectDistinct({ userId: users.id, name: users.name })
      .from(groupMembers)
      .innerJoin(users, eq(users.id, groupMembers.userId))
      .where(
        and(
          inArray(groupMembers.groupId, groupIds),
          isNull(groupMembers.leftAt),
          ne(groupMembers.userId, userId)
        )
      );
    for (const m of mates) byId.set(m.userId, m);
  }

  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Guard for expenses/settlements outside a group: every referenced user must
 * be the caller, a friend, or someone from one of the caller's groups
 * (or in `alsoAllowed`, e.g. people already on the expense being edited).
 */
export async function assertKnownPeople(
  userId: string,
  ids: string[],
  alsoAllowed: string[] = []
): Promise<void> {
  const allowed = new Set<string>([userId, ...alsoAllowed]);
  const needsLookup = ids.some((id) => !allowed.has(id));
  if (needsLookup) {
    for (const p of await listPeople(userId)) allowed.add(p.userId);
  }
  for (const id of ids) {
    if (!allowed.has(id)) {
      throw new NotFoundError("You can only add your friends or people from your groups");
    }
  }
}
