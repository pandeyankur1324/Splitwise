import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { listGroupExpenses } from "@/lib/expenses/queries";
import { formatMoney } from "@/lib/money";

export default async function GroupExpensesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { id } = await params;
  const { q } = await searchParams;
  await requireUser();
  const items = await listGroupExpenses(id, 50, q);

  return (
    <main className="flex flex-col gap-4 p-6">
      <Link href={`/add?group=${id}`} className="btn-primary">
        + Add expense
      </Link>

      <form method="get" className="flex gap-2">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search expenses"
          maxLength={100}
          className="min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-base outline-none focus:border-brand-500 dark:border-neutral-700 dark:bg-neutral-900"
        />
        <button type="submit" className="btn-secondary px-4 py-2 text-sm">
          Search
        </button>
      </form>

      {items.length === 0 ? (
        <div className="card text-sm text-neutral-500">
          <p className="font-medium text-neutral-800 dark:text-neutral-200">
            {q ? "No matching expenses" : "No expenses yet"}
          </p>
          <p className="mt-1">
            {q ? (
              <Link href={`/groups/${id}`} className="text-brand-600 hover:underline">
                Clear search
              </Link>
            ) : (
              "Add the first one to start tracking who owes what."
            )}
          </p>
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

      {items.length > 0 && !q && (
        <a
          href={`/groups/${id}/export`}
          className="text-center text-sm text-brand-600 hover:underline"
        >
          Download CSV
        </a>
      )}
    </main>
  );
}
