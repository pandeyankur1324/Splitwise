import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getUserRole } from "@/lib/groups/permissions";
import { listGroupMembers } from "@/lib/groups/queries";
import { getExpenseFull } from "@/lib/expenses/queries";
import { fromMinor } from "@/lib/money";
import { EditExpenseForm } from "@/components/expense/edit-expense-form";

export default async function EditExpensePage({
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
  if (expense.createdBy !== user.id && role === "member") notFound();

  const members = await listGroupMembers(id);

  return (
    <main className="flex flex-col gap-4 p-6">
      <h2 className="text-xl font-bold">Edit expense</h2>
      <EditExpenseForm
        expenseId={expenseId}
        meId={user.id}
        members={members.map((m) => ({ userId: m.userId, name: m.name }))}
        initial={{
          description: expense.description,
          amount: fromMinor(expense.amountMinor),
          notes: expense.notes ?? "",
          payerId: payers[0]?.userId ?? user.id,
          participantIds: splits.map((s) => s.userId),
          splitType: expense.splitType,
          splitValues: Object.fromEntries(
            splits.map((s) => [
              s.userId,
              s.inputValue === null
                ? ""
                : expense.splitType === "share"
                  ? s.inputValue.toString()
                  : fromMinor(s.inputValue),
            ])
          ),
        }}
      />
    </main>
  );
}
