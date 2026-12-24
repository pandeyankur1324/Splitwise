import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { getFriendBalances } from "@/lib/expenses/friends";
import { formatMoney } from "@/lib/money";
import { PeopleNav } from "@/components/people-nav";
import { AddFriendForm } from "@/components/add-friend-form";

export const metadata = { title: "Friends — Splitwise" };

export default async function FriendsPage() {
  const user = await requireUser();
  const friends = await getFriendBalances(user.id);

  return (
    <main className="flex flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Friends</h1>
        <Link href="/add?mode=people" className="btn-primary px-4 py-2 text-sm">
          + Expense
        </Link>
      </header>
      <PeopleNav active="friends" />

      <AddFriendForm />

      {friends.length === 0 ? (
        <div className="card text-sm text-neutral-500">
          <p className="font-medium text-neutral-800 dark:text-neutral-200">No friends yet</p>
          <p className="mt-1">
            Add someone by email to split expenses with them directly, without a group.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {friends.map((f) => (
            <li key={f.userId}>
              <Link
                href={`/friends/${f.userId}`}
                className="card flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/15 font-semibold text-brand-700 dark:text-brand-500">
                    {f.name.slice(0, 1).toUpperCase()}
                  </div>
                  <span className="truncate font-medium">{f.name}</span>
                </div>
                {f.netMinor === 0n ? (
                  <span className="shrink-0 text-sm text-neutral-500">settled up</span>
                ) : f.netMinor > 0n ? (
                  <span className="shrink-0 text-sm font-medium text-green-700 dark:text-green-400">
                    owes you {formatMoney(f.netMinor)}
                  </span>
                ) : (
                  <span className="shrink-0 text-sm font-medium text-red-600 dark:text-red-400">
                    you owe {formatMoney(-f.netMinor)}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
