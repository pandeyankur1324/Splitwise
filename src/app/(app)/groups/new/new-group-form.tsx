"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";
import { createGroupAction } from "@/lib/groups/actions";
import { idle } from "@/lib/validation/schemas";

export function NewGroupForm() {
  const [state, action] = useActionState(createGroupAction, idle);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Group name"
        name="name"
        type="text"
        placeholder="e.g. Goa trip, Flatmates, Family"
        required
        maxLength={80}
        error={state.fieldErrors?.name?.[0]}
      />
      <Field
        label="Description (optional)"
        name="description"
        type="text"
        placeholder="What's this group for?"
        maxLength={200}
        error={state.fieldErrors?.description?.[0]}
      />
      <Field
        label="Currency"
        name="currency"
        type="text"
        defaultValue="INR"
        maxLength={3}
        style={{ textTransform: "uppercase" }}
        error={state.fieldErrors?.currency?.[0]}
      />
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="simplifyDebts"
          defaultChecked
          className="h-5 w-5 rounded accent-brand-500"
        />
        <span>Simplify debts (fewer payments to settle up)</span>
      </label>
      {state.error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.error}
        </p>
      )}
      <SubmitButton pendingText="Creating...">Create group</SubmitButton>
    </form>
  );
}
