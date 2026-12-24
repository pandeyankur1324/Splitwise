import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { timeAgo } from "@/lib/activity/describe";
import type { CommentItem } from "@/lib/comments/queries";
import { CommentForm, DeleteCommentButton } from "./comments";
import { DeleteExpenseButton } from "./delete-button";

type Props = {
  expense: {
    id: string;
    description: string;
    amountMinor: bigint;
    currency: string;
    occurredAt: Date;
    notes: string | null;
  };
  payers: { userId: string; name: string; paidMinor: bigint }[];
  splits: { userId: string; name: string; oweMinor: bigint }[];
  comments: CommentItem[];
  viewerId: string;
  canEdit: boolean;
  canModerate: boolean;
  backHref: string;
  backLabel: string;
  editHref: string;
};

export function ExpenseDetailView({
  expense,
  payers,
  splits,
  comments,
  viewerId,
  canEdit,
  canModerate,
  backHref,
  backLabel,
  editHref,
}: Props) {
  return (
    <main className="flex flex-col gap-4 p-6">
      <Link href={backHref} className="text-sm text-neutral-500 hover:underline">
        ← {backLabel}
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
                    {c.userId === viewerId ? "You" : c.authorName}
                  </span>
                  <span className="text-xs text-neutral-500">{timeAgo(c.createdAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.body}</p>
                {(c.userId === viewerId || canModerate) && (
                  <div className="mt-1 text-right">
                    <DeleteCommentButton commentId={c.id} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <CommentForm expenseId={expense.id} />
      </section>

      {canEdit && (
        <div className="flex flex-col gap-2">
          <Link href={editHref} className="btn-secondary w-full">
            Edit expense
          </Link>
          <DeleteExpenseButton expenseId={expense.id} />
        </div>
      )}
    </main>
  );
}
