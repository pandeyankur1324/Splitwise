import { listGroupMembers, listGroupsForUser } from "@/lib/groups/queries";
import { computeBalances } from "./balances";
import { loadGroupLedger } from "./queries";
import { getFriendBalances, type FriendBalance } from "./friends";

export type GroupBalance = {
  groupId: string;
  groupName: string;
  currency: string;
  netMinor: bigint;
};

export type BalanceSummary = {
  groups: GroupBalance[];
  friends: FriendBalance[];
  /** Per-currency totals: owed = sum of positive nets, owe = sum of negative nets (positive number). */
  totals: Record<string, { owedMinor: bigint; oweMinor: bigint }>;
};

// Expenses outside groups are always recorded in INR for now.
const FRIEND_CURRENCY = "INR";

export async function getBalanceSummary(userId: string): Promise<BalanceSummary> {
  const [groups, friends] = await Promise.all([
    listGroupsForUser(userId),
    getFriendBalances(userId),
  ]);

  const rows = await Promise.all(
    groups.map(async (g): Promise<GroupBalance> => {
      const [members, ledger] = await Promise.all([
        listGroupMembers(g.id),
        loadGroupLedger(g.id),
      ]);
      const balances = computeBalances(
        members.map((m) => m.userId),
        ledger.expenses,
        ledger.settlements
      );
      const mine = balances.find((b) => b.userId === userId)?.netMinor ?? 0n;
      return { groupId: g.id, groupName: g.name, currency: g.currency, netMinor: mine };
    })
  );

  const totals: BalanceSummary["totals"] = {};
  const tally = (currency: string, net: bigint) => {
    const t = (totals[currency] ??= { owedMinor: 0n, oweMinor: 0n });
    if (net > 0n) t.owedMinor += net;
    else if (net < 0n) t.oweMinor += -net;
  };
  for (const r of rows) tally(r.currency, r.netMinor);
  for (const f of friends) tally(FRIEND_CURRENCY, f.netMinor);

  return { groups: rows, friends, totals };
}
