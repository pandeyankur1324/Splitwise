"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { deleteExpenseAction } from "@/lib/expenses/actions";
import { idle } from "@/lib/validation/schemas";
import { SubmitButton } from "@/components/submit-button";

export function DeleteExpenseButton({
  groupId,
  expenseId,
}: {
  groupId: string;
  expenseId: string;
}) {
  const router = useRouter();
  const [state, action] = useActionState(deleteExpenseAction, idle);

  useEffect(() => {
    if (state.ok) router.replace(`/groups/${groupId}`);
  }, [state.ok, groupId, router]);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Delete this expense?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="expenseId" value={expenseId} />
      {state.error && <p className="mb-2 text-sm text-red-600">{state.error}</p>}
      <SubmitButton
        pendingText="Deleting..."
        className="btn-secondary w-full border-red-300 text-red-600"
      >
        Delete expense
      </SubmitButton>
    </form>
  );
}
