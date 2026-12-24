import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { getBalanceSummary } from "@/lib/expenses/summary";
import { listActivityForUser } from "@/lib/activity/queries";
import { ActivityList } from "@/components/activity-list";
import { QuickAdd } from "@/components/quick-add";
import { loadDirectory } from "@/lib/people/directory";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "Home — Splitwise" };

export default async function HomePage() {
  const user = await requireUser();
  const [summary, activity, directory] = await Promise.all([
    getBalanceSummary(user.id),
    listActivityForUser(user.id, 5),
    loadDirectory(user.id),
  ]);

  const currencies = Object.keys(summary.totals);
  const activeFriends = summary.friends.filter((f) => f.netMinor !== 0n);
  const hasAny = summary.groups.length > 0 || summary.friends.length > 0;

  return (
    <main className="flex flex-col gap-6 p-6">
      <header>
        <p className="text-sm text-neutral-500">Hi {user.name.split(" ")[0]}</p>
        <h1 className="mt-1 text-2xl font-bold">Your balance</h1>
      </header>

      <QuickAdd
        groups={directory.groups}
        membersByGroup={directory.membersByGroup}
        people={directory.people}
        meId={user.id}
        meName={user.name}
      />

      {!hasAny ? (
        <section className="card text-sm text-neutral-500">
          <p>Nothing to split yet.</p>
          <div className="mt-2 flex gap-4">
            <Link href="/groups/new" className="text-brand-600 hover:underline">
              Create a group →
            </Link>
            <Link href="/friends" className="text-brand-600 hover:underline">
              Add a friend →
            </Link>
          </div>
        </section>
      ) : (
        <>
          {currencies.map((cur) => {
            const t = summary.totals[cur]!;
            const net = t.owedMinor - t.oweMinor;
            return (
              <section key={cur} className="flex flex-col gap-3">
                <div className="card">
                  <p className="text-sm text-neutral-500">Overall ({cur})</p>
                  <p
                    className={[
                      "mt-1 text-3xl font-bold",
                      net > 0n ? "text-green-600" : net < 0n ? "text-red-600" : "text-neutral-400",
                    ].join(" ")}
                  >
                    {net < 0n ? "-" : ""}
                    {formatMoney(net < 0n ? -net : net, cur)}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="card">
                    <p className="text-xs text-neutral-500">You are owed</p>
                    <p className="mt-1 text-xl font-semibold text-green-600">
                      {formatMoney(t.owedMinor, cur)}
                    </p>
                  </div>
                  <div className="card">
                    <p className="text-xs text-neutral-500">You owe</p>
                    <p className="mt-1 text-xl font-semibold text-red-600">
                      {formatMoney(t.oweMinor, cur)}
                    </p>
                  </div>
                </div>
              </section>
            );
          })}

          {activeFriends.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-medium text-neutral-600 dark:text-neutral-400">
                By friend
              </h2>
              <ul className="flex flex-col gap-2">
                {activeFriends.map((f) => (
                  <li key={f.userId}>
                    <Link
                      href={`/friends/${f.userId}`}
                      className="card flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800"
                    >
                      <span className="truncate">{f.name}</span>
                      {f.netMinor > 0n ? (
                        <span className="text-sm font-medium text-green-700 dark:text-green-400">
                          owes you {formatMoney(f.netMinor)}
                        </span>
                      ) : (
                        <span className="text-sm font-medium text-red-600 dark:text-red-400">
                          you owe {formatMoney(-f.netMinor)}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {summary.groups.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-medium text-neutral-600 dark:text-neutral-400">
              By group
            </h2>
            <ul className="flex flex-col gap-2">
              {summary.groups.map((g) => (
                <li key={g.groupId}>
                  <Link
                    href={`/groups/${g.groupId}/balances`}
                    className="card flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800"
                  >
                    <span className="truncate">{g.groupName}</span>
                    {g.netMinor === 0n ? (
                      <span className="text-sm text-neutral-500">settled up</span>
                    ) : g.netMinor > 0n ? (
                      <span className="text-sm font-medium text-green-700 dark:text-green-400">
                        you get {formatMoney(g.netMinor, g.currency)}
                      </span>
                    ) : (
                      <span className="text-sm font-medium text-red-600 dark:text-red-400">
                        you owe {formatMoney(-g.netMinor, g.currency)}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          )}
        </>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
            Recent activity
          </h2>
          <Link href="/activity" className="text-xs text-brand-600 hover:underline">
            See all
          </Link>
        </div>
        <ActivityList items={activity} />
      </section>
    </main>
  );
}
