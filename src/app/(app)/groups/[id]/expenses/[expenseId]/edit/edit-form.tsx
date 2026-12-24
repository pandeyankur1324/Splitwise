"use client";

import { useActionState, useState } from "react";
import { updateExpenseAction } from "@/lib/expenses/actions";
import { idle } from "@/lib/validation/schemas";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";

type Person = { userId: string; name: string };

export function EditExpenseForm({
  expenseId,
  meId,
  members,
  initial,
}: {
  expenseId: string;
  meId: string;
  members: Person[];
  initial: {
    description: string;
    amount: string;
    notes: string;
    payerId: string;
    participantIds: string[];
  };
}) {
  const [state, action] = useActionState(updateExpenseAction, idle);
  const [selected, setSelected] = useState(initial.participantIds);
  const label = (m: Person) => (m.userId === meId ? `${m.name} (you)` : m.name);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="expenseId" value={expenseId} />
      <Field
        label="Description"
        name="description"
        defaultValue={initial.description}
        maxLength={200}
        required
        error={state.fieldErrors?.description?.[0]}
      />
      <Field
        label="Amount"
        name="amount"
        inputMode="decimal"
        defaultValue={initial.amount}
        required
        error={state.fieldErrors?.amount?.[0]}
      />
      <Field label="Notes" name="notes" defaultValue={initial.notes} maxLength={500} />

      <label className="block">
        <span className="mb-1 block text-sm font-medium">Paid by</span>
        <select
          name="payerUserId"
          defaultValue={initial.payerId}
          className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base dark:border-neutral-700 dark:bg-neutral-900"
        >
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {label(m)}
            </option>
          ))}
        </select>
      </label>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Split equally between</legend>
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.userId}>
              <label className="card flex cursor-pointer items-center gap-3 py-3">
                <input
                  type="checkbox"
                  name="participantUserIds"
                  value={m.userId}
                  checked={selected.includes(m.userId)}
                  onChange={() =>
                    setSelected((s) =>
                      s.includes(m.userId)
                        ? s.filter((x) => x !== m.userId)
                        : [...s, m.userId]
                    )
                  }
                  className="h-5 w-5 accent-brand-500"
                />
                <span>{label(m)}</span>
              </label>
            </li>
          ))}
        </ul>
        {state.fieldErrors?.participantUserIds?.[0] && (
          <p className="mt-1 text-sm text-red-600">
            {state.fieldErrors.participantUserIds[0]}
          </p>
        )}
      </fieldset>

      {state.error && !state.ok && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      <SubmitButton pendingText="Saving...">Save changes</SubmitButton>
    </form>
  );
}
