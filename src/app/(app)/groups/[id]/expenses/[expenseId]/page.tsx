import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getUserRole } from "@/lib/groups/permissions";
import { getExpenseFull } from "@/lib/expenses/queries";
import { formatMoney } from "@/lib/money";
import { DeleteExpenseButton } from "./delete-button";

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string; expenseId: string }>;
}) {
  const { id, expenseId } = await params;
  const user = await requireUser();
  const role = await getUserRole(id, user.id);
  if (!role) notFound();

  const full = await getExpenseFull(expenseId);
  if (!full || full.expense.groupId !== id) notFound();
  const { expense, payers, splits } = full;
  const canDelete = expense.createdBy === user.id || role !== "member";

  return (
    <main className="flex flex-col gap-4 p-6">
      <Link href={`/groups/${id}`} className="text-sm text-neutral-500 hover:underline">
        ← Expenses
      </Link>
      <header>
        <h2 className="text-xl font-bold">{expense.description}</h2>
        <p className="text-2xl font-semibold">
          {formatMoney(expense.amountMinor, expense.currency)}
        </p>
        <p className="text-xs text-neutral-500">
          {expense.occurredAt.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
        {expense.notes && <p className="mt-2 text-sm">{expense.notes}</p>}
      </header>

      <section className="card">
        <h3 className="mb-2 text-sm font-semibold">Paid by</h3>
        <ul className="flex flex-col gap-1 text-sm">
          {payers.map((p) => (
            <li key={p.userId} className="flex justify-between">
              <span>{p.name}</span>
              <span>{formatMoney(p.paidMinor, expense.currency)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h3 className="mb-2 text-sm font-semibold">Split</h3>
        <ul className="flex flex-col gap-1 text-sm">
          {splits.map((s) => (
            <li key={s.userId} className="flex justify-between">
              <span>{s.name}</span>
              <span>{formatMoney(s.oweMinor, expense.currency)}</span>
            </li>
          ))}
        </ul>
      </section>

      {canDelete && <DeleteExpenseButton groupId={id} expenseId={expenseId} />}
    </main>
  );
}
