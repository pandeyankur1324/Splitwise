import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getGroup, listGroupMembers } from "@/lib/groups/queries";
import { getUserRole } from "@/lib/groups/permissions";
import { loadGroupLedger } from "@/lib/expenses/queries";
import { computeBalances, simplifyDebts } from "@/lib/expenses/balances";
import { formatMoney } from "@/lib/money";
import { SettleButton } from "@/components/settle-button";

export default async function GroupBalancesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  if (!(await getUserRole(id, user.id))) notFound();
  const group = await getGroup(id);
  if (!group) notFound();

  const [members, ledger] = await Promise.all([
    listGroupMembers(id),
    loadGroupLedger(id),
  ]);

  const names = new Map(members.map((m) => [m.userId, m.name]));
  const nameOf = (uid: string) =>
    uid === user.id ? "You" : (names.get(uid) ?? "Former member");

  const balances = computeBalances(
    members.map((m) => m.userId),
    ledger.expenses,
    ledger.settlements
  );
  const payments = simplifyDebts(balances);
  const fmt = (n: bigint) => formatMoney(n < 0n ? -n : n, group.currency);

  return (
    <main className="flex flex-col gap-6 p-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Balances</h2>
        <ul className="flex flex-col gap-2">
          {balances.map((b) => (
            <li key={b.userId} className="card flex items-center justify-between">
              <span className="truncate">{nameOf(b.userId)}</span>
              {b.netMinor === 0n ? (
                <span className="text-sm text-neutral-500">settled up</span>
              ) : b.netMinor > 0n ? (
                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                  gets {fmt(b.netMinor)}
                </span>
              ) : (
                <span className="text-sm font-medium text-red-600 dark:text-red-400">
                  owes {fmt(b.netMinor)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Settle up</h2>
        {payments.length === 0 ? (
          <div className="card text-sm text-neutral-500">Everyone is settled up.</div>
        ) : (
          <ul className="flex flex-col gap-2">
            {payments.map((p) => (
              <li key={`${p.fromUserId}-${p.toUserId}`} className="card">
                <p className="text-sm">
                  <strong>{nameOf(p.fromUserId)}</strong> pays{" "}
                  <strong>{nameOf(p.toUserId)}</strong>{" "}
                  <strong>{fmt(p.amountMinor)}</strong>
                </p>
                <SettleButton
                  groupId={id}
                  fromUserId={p.fromUserId}
                  toUserId={p.toUserId}
                  amountMinor={p.amountMinor.toString()}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
