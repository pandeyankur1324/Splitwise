"use client";

import { useActionState, useState } from "react";
import { removeMemberAction } from "@/lib/groups/actions";
import { idle } from "@/lib/validation/schemas";

export function RemoveMemberButton({
  groupId,
  userId,
}: {
  groupId: string;
  userId: string;
}) {
  const [state, action, pending] = useActionState(removeMemberAction, idle);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-xs text-red-600 hover:underline"
      >
        Remove
      </button>
    );
  }

  return (
    <form action={action} className="flex items-center gap-1">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="userId" value={userId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-red-600 px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
      >
        {pending ? "..." : "Confirm"}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-full border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700"
      >
        Cancel
      </button>
      {state.error && (
        <span className="ml-1 text-xs text-red-600">{state.error}</span>
      )}
    </form>
  );
}
