"use client";

import { useActionState } from "react";
import { acceptInviteAction } from "@/lib/groups/actions";
import { idle } from "@/lib/validation/schemas";

export function AcceptInviteForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptInviteAction, idle);
  return (
    <form action={action} className="flex w-full flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Joining..." : "Join group"}
      </button>
      {state.error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.error}
        </p>
      )}
    </form>
  );
}
