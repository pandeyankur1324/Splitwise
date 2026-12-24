"use client";

import { useActionState, useEffect, useRef } from "react";
import { addFriendAction } from "@/lib/people/actions";
import { idle } from "@/lib/validation/schemas";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";

export function AddFriendForm() {
  const [state, action] = useActionState(addFriendAction, idle);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="card flex flex-col gap-3">
      <Field
        label="Add a friend by email"
        name="email"
        type="email"
        autoComplete="off"
        placeholder="friend@example.com"
        required
        error={state.fieldErrors?.email?.[0]}
      />
      {state.error && !state.ok && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state.ok && state.message && (
        <p className="text-sm text-green-700 dark:text-green-400">{state.message}</p>
      )}
      <SubmitButton pendingText="Adding…" className="btn-primary w-full py-2">
        Add friend
      </SubmitButton>
    </form>
  );
}
