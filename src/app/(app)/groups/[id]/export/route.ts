import { currentUser } from "@/lib/auth/current-user";
import { getUserRole } from "@/lib/groups/permissions";
import { getGroup } from "@/lib/groups/queries";
import { listGroupExpenses } from "@/lib/expenses/queries";
import { fromMinor } from "@/lib/money";
import { toCsv } from "@/lib/csv";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return new Response("Not signed in", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await getUserRole(id, user.id))) {
    return new Response("Not found", { status: 404 });
  }
  const group = await getGroup(id);
  if (!group) return new Response("Not found", { status: 404 });

  const items = await listGroupExpenses(id, 5000);
  const rows = [
    ["Date", "Description", "Amount", "Currency", "Paid by", "People"],
    ...items.map((e) => [
      e.occurredAt.toISOString().slice(0, 10),
      e.description,
      fromMinor(e.amountMinor),
      e.currency,
      e.payerNames.join("; "),
      String(e.participantCount),
    ]),
  ];

  const filename = `${group.name.replace(/[^\w-]+/g, "_").slice(0, 40) || "group"}-expenses.csv`;
  return new Response("﻿" + toCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
