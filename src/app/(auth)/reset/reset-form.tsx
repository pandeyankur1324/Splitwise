"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";
import { resetAction } from "@/lib/auth/actions";
import { idle } from "@/lib/validation/schemas";

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetAction, idle);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        error={state.fieldErrors?.password?.[0]}
      />
      {state.error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.error}
        </p>
      )}
      <SubmitButton pendingText="Saving...">Save password</SubmitButton>
    </form>
  );
}
