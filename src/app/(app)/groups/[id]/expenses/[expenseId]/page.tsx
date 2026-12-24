import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getUserRole } from "@/lib/groups/permissions";
import { getExpenseFull } from "@/lib/expenses/queries";
import { formatMoney } from "@/lib/money";
import { listExpenseComments } from "@/lib/comments/queries";
import { timeAgo } from "@/lib/activity/describe";
import { DeleteExpenseButton } from "./delete-button";
import { CommentForm, DeleteCommentButton } from "./comments";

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
  const comments = await listExpenseComments(expenseId);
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

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Comments</h3>
        {comments.length === 0 ? (
          <p className="text-sm text-neutral-500">No comments yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {comments.map((c) => (
              <li key={c.id} className="card">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    {c.userId === user.id ? "You" : c.authorName}
                  </span>
                  <span className="text-xs text-neutral-500">{timeAgo(c.createdAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.body}</p>
                {(c.userId === user.id || role !== "member") && (
                  <div className="mt-1 text-right">
                    <DeleteCommentButton commentId={c.id} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <CommentForm expenseId={expenseId} />
      </section>

      {canDelete && (
        <div className="flex flex-col gap-2">
          <Link
            href={`/groups/${id}/expenses/${expenseId}/edit`}
            className="btn-secondary w-full"
          >
            Edit expense
          </Link>
          <DeleteExpenseButton groupId={id} expenseId={expenseId} />
        </div>
      )}
    </main>
  );
}
