import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { listGroupsForUser } from "@/lib/groups/queries";
import { PeopleNav } from "@/components/people-nav";

export const metadata = { title: "Groups — Splitwise" };

export default async function GroupsPage() {
  const user = await requireUser();
  const groups = await listGroupsForUser(user.id);

  return (
    <main className="flex flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Groups</h1>
        <Link href="/groups/new" className="btn-primary px-4 py-2 text-sm">
          + New
        </Link>
      </header>
      <PeopleNav active="groups" />

      {groups.length === 0 ? (
        <div className="card text-sm text-neutral-500">
          <p className="font-medium text-neutral-800 dark:text-neutral-200">
            No groups yet
          </p>
          <p className="mt-1">
            Create one to start splitting expenses — like a trip, flatmates, or a
            family budget.
          </p>
          <Link
            href="/groups/new"
            className="mt-3 inline-block text-brand-600 hover:underline"
          >
            Create a group →
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/groups/${g.id}`}
                className="card flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-lg font-bold text-brand-700 dark:text-brand-500">
                    {g.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{g.name}</p>
                    <p className="truncate text-xs text-neutral-500">
                      {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                      {g.description ? ` · ${g.description}` : ""}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-neutral-400">
                  {g.currency}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
