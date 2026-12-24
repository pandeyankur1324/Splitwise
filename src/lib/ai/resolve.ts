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

export type GroupRef = { id: string; name: string };

/** Resolve a typed group name: exact, then unique prefix, then unique substring. */
export function resolveGroup(token: string, groups: GroupRef[]): string | null {
  const t = token.trim().toLowerCase();
  if (!t) return null;
  const tiers = [
    groups.filter((g) => g.name.toLowerCase() === t),
    groups.filter((g) => g.name.toLowerCase().startsWith(t)),
    groups.filter((g) => g.name.toLowerCase().includes(t)),
  ];
  for (const tier of tiers) {
    if (tier.length === 1) return tier[0]!.id;
    if (tier.length > 1) return null;
  }
  return null;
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
