import type { Intent } from "./intent";
import {
  resolveGroup,
  resolveParticipants,
  resolvePerson,
  type GroupRef,
  type Person,
} from "./resolve";

export type Directory = {
  meId: string;
  meName: string;
  groups: GroupRef[];
  membersByGroup: Record<string, Person[]>;
  /** Friends and people from your groups, excluding you. */
  people: Person[];
};

export type ExpenseDraft = {
  mode: "group" | "people";
  /** Empty string while the user still has to choose a group. */
  groupId: string;
  description: string;
  amount: string;
  payerId: string;
  participantIds: string[];
  notes: string[];
};

export type SettleDraft =
  | {
      ok: true;
      fromUserId: string;
      toUserId: string;
      amount: string;
      groupId: string | null;
      /** Groups that contain both people; the user may settle inside one of them. */
      eligibleGroupIds: string[];
    }
  | { ok: false; error: string };

function pool(dir: Directory): Person[] {
  return [{ userId: dir.meId, name: dir.meName }, ...dir.people];
}

export function draftFromExpense(
  intent: Extract<Intent, { kind: "expense" }>,
  dir: Directory
): ExpenseDraft {
  const everyone = pool(dir);
  const notes: string[] = [];

  let groupId = intent.group ? resolveGroup(intent.group, dir.groups) : null;
  if (intent.group && !groupId) {
    notes.push(`Couldn't find a group called "${intent.group}".`);
  }

  const payerId = resolvePerson(intent.payer, everyone, dir.meId) ?? dir.meId;
  const base = {
    description: intent.description,
    amount: intent.amount,
    payerId,
  };

  if (intent.participants === "all") {
    if (!groupId && dir.groups.length === 1) groupId = dir.groups[0]!.id;
    if (groupId) {
      const ids = (dir.membersByGroup[groupId] ?? []).map((m) => m.userId);
      return { mode: "group", groupId, participantIds: ids, notes, ...base };
    }
    if (dir.groups.length > 1) {
      notes.push("Which group is this for? Pick one below.");
      return { mode: "group", groupId: "", participantIds: [], notes, ...base };
    }
    notes.push("You're not in a group yet, so pick who to split with.");
    return { mode: "people", groupId: "", participantIds: [dir.meId], notes, ...base };
  }

  const candidates = groupId ? (dir.membersByGroup[groupId] ?? []) : everyone;
  const { userIds, unresolved } = resolveParticipants(
    intent.participants,
    candidates,
    dir.meId
  );
  if (unresolved.length > 0) {
    notes.push(
      groupId
        ? `Couldn't find ${unresolved.join(", ")} in that group.`
        : `Couldn't find ${unresolved.join(", ")}. Add them as a friend first.`
    );
  }
  if (payerId === dir.meId && !userIds.includes(dir.meId)) userIds.push(dir.meId);

  return {
    mode: groupId ? "group" : "people",
    groupId: groupId ?? "",
    participantIds: userIds,
    notes,
    ...base,
  };
}

export function draftFromSettlement(
  intent: Extract<Intent, { kind: "settlement" }>,
  dir: Directory
): SettleDraft {
  const everyone = pool(dir);
  const from = resolvePerson(intent.fromName, everyone, dir.meId);
  const to = resolvePerson(intent.toName, everyone, dir.meId);
  if (!from || !to || from === to) {
    return { ok: false, error: "Couldn't tell who paid whom. Try \"nikhil ko 300 dede\"." };
  }

  const eligibleGroupIds = dir.groups
    .filter((g) => {
      const ids = new Set((dir.membersByGroup[g.id] ?? []).map((m) => m.userId));
      return ids.has(from) && ids.has(to);
    })
    .map((g) => g.id);

  const named = intent.group ? resolveGroup(intent.group, dir.groups) : null;
  return {
    ok: true,
    fromUserId: from,
    toUserId: to,
    amount: intent.amount,
    groupId: named && eligibleGroupIds.includes(named) ? named : null,
    eligibleGroupIds,
  };
}
