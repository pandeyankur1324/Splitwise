import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getExpenseAccess } from "@/lib/expenses/access";
import { getExpenseFull } from "@/lib/expenses/queries";
import { listPeople } from "@/lib/people/queries";
import { fromMinor } from "@/lib/money";
import { EditExpenseForm } from "@/components/expense/edit-expense-form";

export default async function EditPeopleExpensePage({
  params,
}: {
  params: Promise<{ expenseId: string }>;
}) {
  const { expenseId } = await params;
  const user = await requireUser();

  const access = await getExpenseAccess(expenseId, user.id);
  if (!access || !access.canEdit) notFound();
  if (access.groupId) redirect(`/groups/${access.groupId}/expenses/${expenseId}/edit`);

  const full = await getExpenseFull(expenseId);
  if (!full) notFound();
  const { expense, payers, splits } = full;

  // Offer the people already on the expense plus everyone else you can add.
  const byId = new Map<string, { userId: string; name: string }>();
  byId.set(user.id, { userId: user.id, name: user.name });
  for (const p of [...payers, ...splits]) byId.set(p.userId, { userId: p.userId, name: p.name });
  for (const p of await listPeople(user.id)) byId.set(p.userId, p);

  return (
    <main className="flex flex-col gap-4 p-6">
      <h2 className="text-xl font-bold">Edit expense</h2>
      <EditExpenseForm
        expenseId={expenseId}
        meId={user.id}
        members={[...byId.values()]}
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
