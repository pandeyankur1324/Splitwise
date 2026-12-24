import { requireUser } from "@/lib/auth/current-user";
import { listGroupsForUser, listMembersForGroups } from "@/lib/groups/queries";
import { AddExpense } from "./add-expense";

export const metadata = { title: "Add expense — Splitwise" };

export default async function AddPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>;
}) {
  const user = await requireUser();
  const { group } = await searchParams;
  const groups = await listGroupsForUser(user.id);
  const membersByGroup = await listMembersForGroups(groups.map((g) => g.id));
  const initialGroupId =
    groups.find((g) => g.id === group)?.id ?? groups[0]?.id ?? "";

  return (
    <main className="flex flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">Add expense</h1>
      </header>
      <AddExpense
        groups={groups.map((g) => ({ id: g.id, name: g.name, currency: g.currency }))}
        membersByGroup={membersByGroup}
        meId={user.id}
        initialGroupId={initialGroupId}
      />
    </main>
  );
}
