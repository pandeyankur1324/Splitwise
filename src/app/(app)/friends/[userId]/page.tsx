import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import { getFriendLedger } from "@/lib/expenses/friends";
import { listPeople } from "@/lib/people/queries";
import { formatMoney } from "@/lib/money";
import { SettleButton } from "@/components/settle-button";
import { RemoveFriendButton } from "@/components/remove-friend-button";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function FriendDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId: otherId } = await params;
  const user = await requireUser();
  if (!UUID.test(otherId) || otherId === user.id) notFound();

  const [ledger, people, [other]] = await Promise.all([
    getFriendLedger(user.id, otherId),
    listPeople(user.id),
    db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, otherId)).limit(1),
  ]);
  // Only people you know, or have shared expenses with, are viewable.
  const known = people.some((p) => p.userId === otherId) || ledger.items.length > 0;
  if (!other || !known) notFound();

  const { netMinor, items } = ledger;
  const abs = netMinor < 0n ? -netMinor : netMinor;
  const first = other.name.split(/\s+/)[0] ?? other.name;

  return (
    <main className="flex flex-col gap-4 p-6">
      <Link href="/friends" className="text-sm text-neutral-500 hover:underline">
        ← Friends
      </Link>

      <header className="card">
        <h1 className="text-xl font-bold">{other.name}</h1>
        {netMinor === 0n ? (
          <p className="mt-1 text-neutral-500">You&apos;re settled up</p>
        ) : netMinor > 0n ? (
          <p className="mt-1 text-lg font-semibold text-green-700 dark:text-green-400">
            {first} owes you {formatMoney(abs)}
          </p>
        ) : (
          <p className="mt-1 text-lg font-semibold text-red-600 dark:text-red-400">
            You owe {first} {formatMoney(abs)}
          </p>
        )}
        {netMinor !== 0n && (
          <SettleButton
            fromUserId={netMinor > 0n ? otherId : user.id}
            toUserId={netMinor > 0n ? user.id : otherId}
            amountMinor={abs.toString()}
            label={netMinor > 0n ? `${first} paid me` : `I paid ${first}`}
          />
        )}
      </header>

      <Link href={`/add?mode=people&with=${otherId}`} className="btn-primary">
        + Add expense with {first}
      </Link>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">History</h2>
        {items.length === 0 ? (
          <div className="card text-sm text-neutral-500">
            No shared expenses yet. Add one to start tracking.
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((it) => {
              const date = it.occurredAt.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
              });
              if (it.kind === "settlement") {
                return (
                  <li key={it.id} className="card flex items-center justify-between text-sm">
                    <span>
                      {it.fromMe ? `You paid ${first}` : `${first} paid you`}
                      <span className="ml-2 text-xs text-neutral-500">{date}</span>
                    </span>
                    <span className="font-medium">{formatMoney(it.amountMinor)}</span>
                  </li>
                );
              }
              const lent = it.effectMinor > 0n;
              const eff = it.effectMinor < 0n ? -it.effectMinor : it.effectMinor;
              return (
                <li key={it.id}>
                  <Link
                    href={`/expenses/${it.id}`}
                    className="card flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{it.description}</p>
                      <p className="text-xs text-neutral-500">
                        {date} · total {formatMoney(it.amountMinor, it.currency)}
                      </p>
                    </div>
                    <span
                      className={[
                        "shrink-0 text-sm font-medium",
                        lent ? "text-green-700 dark:text-green-400" : "text-red-600 dark:text-red-400",
                      ].join(" ")}
                    >
                      {lent ? "you lent" : "you borrowed"} {formatMoney(eff, it.currency)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <RemoveFriendButton userId={otherId} />
    </main>
  );
}
