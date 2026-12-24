import { listGroupsForUser, listMembersForGroups } from "@/lib/groups/queries";
import { listPeople, type Person } from "./queries";

export type DirectoryData = {
  groups: { id: string; name: string; currency: string }[];
  membersByGroup: Record<string, Person[]>;
  people: Person[];
};

/** Everything the add-expense UI needs to offer groups and individual people. */
export async function loadDirectory(userId: string): Promise<DirectoryData> {
  const [groups, people] = await Promise.all([
    listGroupsForUser(userId),
    listPeople(userId),
  ]);
  const membersByGroup = await listMembersForGroups(groups.map((g) => g.id));
  return {
    groups: groups.map((g) => ({ id: g.id, name: g.name, currency: g.currency })),
    membersByGroup,
    people,
  };
}
