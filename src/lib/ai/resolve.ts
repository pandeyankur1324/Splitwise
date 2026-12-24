export type Person = { userId: string; name: string };

const SELF = new Set(["me", "i", "myself", "main", "mai", "mein", "mera", "meri", "mujhe"]);

function firstName(name: string): string {
  return (name.trim().split(/\s+/)[0] ?? "").toLowerCase();
}

/** Resolve a spoken/typed name to a member's userId, or null if missing/ambiguous. */
export function resolvePerson(
  token: string,
  people: Person[],
  meId: string
): string | null {
  const t = token.trim().toLowerCase();
  if (!t) return null;
  if (SELF.has(t)) return meId;

  const exact = people.filter((p) => firstName(p.name) === t);
  if (exact.length === 1) return exact[0]!.userId;
  if (exact.length > 1) return null;

  const prefix = people.filter((p) => p.name.toLowerCase().startsWith(t));
  return prefix.length === 1 ? prefix[0]!.userId : null;
}

export function resolveParticipants(
  participants: string[] | "all",
  people: Person[],
  meId: string
): { userIds: string[]; unresolved: string[] } {
  if (participants === "all") {
    return { userIds: people.map((p) => p.userId), unresolved: [] };
  }
  const userIds: string[] = [];
  const unresolved: string[] = [];
  for (const name of participants) {
    const id = resolvePerson(name, people, meId);
    if (!id) unresolved.push(name);
    else if (!userIds.includes(id)) userIds.push(id);
  }
  return { userIds, unresolved };
}
