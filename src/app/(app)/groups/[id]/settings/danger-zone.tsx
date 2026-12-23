"use client";

import { useActionState, useState } from "react";
import { deleteGroupAction, leaveGroupAction } from "@/lib/groups/actions";
import { idle } from "@/lib/validation/schemas";

export function DangerZone({
  groupId,
  isOwner,
}: {
  groupId: string;
  isOwner: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {!isOwner && <LeaveGroupButton groupId={groupId} />}
      {isOwner && <DeleteGroupButton groupId={groupId} />}
    </div>
  );
}

function LeaveGroupButton({ groupId }: { groupId: string }) {
  const [state, action, pending] = useActionState(leaveGroupAction, idle);
  const [confirming, setConfirming] = useState(false);
  return (
    <form
      action={action}
      className="card border-red-200 dark:border-red-900"
    >
      <input type="hidden" name="groupId" value={groupId} />
      <p className="text-sm font-medium">Leave group</p>
      <p className="mt-1 text-xs text-neutral-500">
        You&apos;ll no longer see this group or its activity.
      </p>
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-3 rounded-full border border-red-300 px-3 py-1.5 text-sm text-red-700 dark:border-red-700 dark:text-red-400"
        >
          Leave
        </button>
      ) : (
        <div className="mt-3 flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-red-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending ? "Leaving..." : "Yes, leave"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="btn-secondary px-3 py-1.5 text-sm"
          >
            Cancel
          </button>
        </div>
      )}
      {state.error && (
        <p className="mt-2 text-sm text-red-600">{state.error}</p>
      )}
    </form>
  );
}

function DeleteGroupButton({ groupId }: { groupId: string }) {
  const [state, action, pending] = useActionState(deleteGroupAction, idle);
  const [confirming, setConfirming] = useState(false);
  return (
    <form
      action={action}
      className="card border-red-200 dark:border-red-900"
    >
      <input type="hidden" name="groupId" value={groupId} />
      <p className="text-sm font-medium">Delete group</p>
      <p className="mt-1 text-xs text-neutral-500">
        Removes the group for everyone. Expenses and activity are preserved for
        audit but hidden.
      </p>
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-3 rounded-full border border-red-300 px-3 py-1.5 text-sm text-red-700 dark:border-red-700 dark:text-red-400"
        >
          Delete group
        </button>
      ) : (
        <div className="mt-3 flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-red-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending ? "Deleting..." : "Yes, delete"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="btn-secondary px-3 py-1.5 text-sm"
          >
            Cancel
          </button>
        </div>
      )}
      {state.error && (
        <p className="mt-2 text-sm text-red-600">{state.error}</p>
      )}
    </form>
  );
}
