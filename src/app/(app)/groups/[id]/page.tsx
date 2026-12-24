import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { listGroupExpenses } from "@/lib/expenses/queries";
import { formatMoney } from "@/lib/money";

export default async function GroupExpensesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireUser();
  const items = await listGroupExpenses(id);

  return (
    <main className="flex flex-col gap-4 p-6">
      <Link href={`/add?group=${id}`} className="btn-primary">
        + Add expense
      </Link>

      {items.length === 0 ? (
        <div className="card text-sm text-neutral-500">
          <p className="font-medium text-neutral-800 dark:text-neutral-200">
            No expenses yet
          </p>
          <p className="mt-1">Add the first one to start tracking who owes what.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((e) => (
            <li key={e.id}>
              <Link
                href={`/groups/${id}/expenses/${e.id}`}
                className="card flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{e.description}</p>
                  <p className="truncate text-xs text-neutral-500">
                    {e.occurredAt.toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {e.payerNames.join(", ")} paid · {e.participantCount} people
                  </p>
                </div>
                <span className="shrink-0 font-semibold">
                  {formatMoney(e.amountMinor, e.currency)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
