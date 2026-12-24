import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getExpenseAccess } from "@/lib/expenses/access";
import { getExpenseFull } from "@/lib/expenses/queries";
import { listExpenseComments } from "@/lib/comments/queries";
import { ExpenseDetailView } from "@/components/expense/expense-detail";

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ expenseId: string }>;
}) {
  const { expenseId } = await params;
  const user = await requireUser();

  const access = await getExpenseAccess(expenseId, user.id);
  if (!access) notFound();
  if (access.groupId) redirect(`/groups/${access.groupId}/expenses/${expenseId}`);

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
      backHref="/friends"
      backLabel="Friends"
      editHref={`/expenses/${expenseId}/edit`}
    />
  );
}
