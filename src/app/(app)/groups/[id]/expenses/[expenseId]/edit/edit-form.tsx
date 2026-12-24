"use client";

import { useActionState, useState } from "react";
import { updateExpenseAction } from "@/lib/expenses/actions";
import { idle } from "@/lib/validation/schemas";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";
import { SplitEditor, type UiSplitType } from "@/components/split-editor";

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
    splitType: UiSplitType;
    splitValues: Record<string, string>;
  };
}) {
  const [state, action] = useActionState(updateExpenseAction, idle);
  const [amount, setAmount] = useState(initial.amount);
  const [selected, setSelected] = useState(initial.participantIds);
  const [splitType, setSplitType] = useState<UiSplitType>(initial.splitType);
  const [values, setValues] = useState(initial.splitValues);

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
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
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
              {m.userId === meId ? `${m.name} (you)` : m.name}
            </option>
          ))}
        </select>
      </label>

      <SplitEditor
        members={members}
        meId={meId}
        amount={amount}
        splitType={splitType}
        onSplitType={setSplitType}
        selected={selected}
        onSelected={setSelected}
        values={values}
        onValues={setValues}
        error={state.fieldErrors?.participantUserIds?.[0]}
      />

      {state.error && !state.ok && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      <SubmitButton pendingText="Saving...">Save changes</SubmitButton>
    </form>
  );
}
