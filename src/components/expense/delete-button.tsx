"use client";

import { useActionState } from "react";
import { deleteExpenseAction } from "@/lib/expenses/actions";
import { idle } from "@/lib/validation/schemas";
import { SubmitButton } from "@/components/submit-button";

// On success the server action redirects, so there is nothing to do client-side.
export function DeleteExpenseButton({ expenseId }: { expenseId: string }) {
  const [state, action] = useActionState(deleteExpenseAction, idle);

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
