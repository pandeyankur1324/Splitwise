"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";
import { updateGroupAction } from "@/lib/groups/actions";
import { idle } from "@/lib/validation/schemas";

export function EditGroupForm({
  groupId,
  defaultName,
  defaultDescription,
  defaultCurrency,
  defaultSimplify,
}: {
  groupId: string;
  defaultName: string;
  defaultDescription: string;
  defaultCurrency: string;
  defaultSimplify: boolean;
}) {
  const [state, action] = useActionState(updateGroupAction, idle);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <Field
        label="Name"
        name="name"
        defaultValue={defaultName}
        maxLength={80}
        error={state.fieldErrors?.name?.[0]}
      />
      <Field
        label="Description"
        name="description"
        defaultValue={defaultDescription}
        maxLength={200}
        error={state.fieldErrors?.description?.[0]}
      />
      <Field
        label="Currency"
        name="currency"
        defaultValue={defaultCurrency}
        maxLength={3}
        error={state.fieldErrors?.currency?.[0]}
      />
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="simplifyDebts"
          defaultChecked={defaultSimplify}
          className="h-5 w-5 rounded accent-brand-500"
        />
        <span>Simplify debts</span>
      </label>
      {state.error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.error}
        </p>
      )}
      {state.ok && state.message && (
        <p className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700 dark:bg-green-950/50 dark:text-green-300">
          {state.message}
        </p>
      )}
      <SubmitButton pendingText="Saving...">Save changes</SubmitButton>
    </form>
  );
}
