import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getExpenseAccess } from "@/lib/expenses/access";
import { getExpenseFull } from "@/lib/expenses/queries";
import { listExpenseComments } from "@/lib/comments/queries";
import { ExpenseDetailView } from "@/components/expense/expense-detail";

export default async function GroupExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string; expenseId: string }>;
}) {
  const { id, expenseId } = await params;
  const user = await requireUser();

  const access = await getExpenseAccess(expenseId, user.id);
  if (!access || access.groupId !== id) notFound();

  const [full, comments] = await Promise.all([
    getExpenseFull(expenseId),
    listExpenseComments(expenseId),
  ]);
  if (!full) notFound();

  return (
    <ExpenseDetailView
      expense={full.expense}
      payers={full.payers}
      splits={full.splits}
      comments={comments}
      viewerId={user.id}
      canEdit={access.canEdit}
      canModerate={access.canModerate}
      backHref={`/groups/${id}`}
      backLabel="Expenses"
      editHref={`/groups/${id}/expenses/${expenseId}/edit`}
    />
  );
}
