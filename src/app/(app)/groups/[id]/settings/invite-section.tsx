"use client";

import { useActionState, useState } from "react";
import {
  createInviteAction,
  revokeInviteAction,
  type InviteLinkResult,
} from "@/lib/groups/actions";
import { idle, type ActionState } from "@/lib/validation/schemas";

const idleInvite: InviteLinkResult = { ok: false };

type Invite = {
  id: string;
  email: string | null;
  status: string;
  expiresAt: Date;
  createdAt: Date;
};

export function InviteSection({
  groupId,
  pendingInvites,
}: {
  groupId: string;
  pendingInvites: Invite[];
}) {
  const [state, action, pending] = useActionState(
    createInviteAction,
    idleInvite
  );
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    if (!state.link) return;
    await navigator.clipboard.writeText(state.link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-col gap-3">
      <form action={action} className="card flex flex-col gap-3">
        <input type="hidden" name="groupId" value={groupId} />
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Create a link anyone can use to join this group. Expires in 7 days.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="btn-primary w-full"
        >
          {pending ? "Generating..." : "Generate invite link"}
        </button>

        {state.link && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="break-all text-xs text-neutral-600 dark:text-neutral-300">
              {state.link}
            </p>
            <button
              type="button"
              onClick={copyLink}
              className="mt-2 text-sm font-medium text-brand-600 hover:underline"
            >
              {copied ? "Copied!" : "Copy link"}
            </button>
          </div>
        )}

        {state.error && (
          <p className="text-sm text-red-600">{state.error}</p>
        )}
      </form>

      {pendingInvites.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Pending invites
          </h3>
          {pendingInvites.map((inv) => (
            <PendingInviteRow key={inv.id} invite={inv} />
          ))}
        </div>
      )}
    </div>
  );
}

function PendingInviteRow({ invite }: { invite: Invite }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    revokeInviteAction,
    idle
  );
  return (
    <form
      action={action}
      className="card flex items-center justify-between gap-3"
    >
      <input type="hidden" name="inviteId" value={invite.id} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">
          {invite.email ?? "Shareable link"}
        </p>
        <p className="text-xs text-neutral-500">
          Expires {new Date(invite.expiresAt).toLocaleDateString()}
        </p>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="shrink-0 text-xs text-red-600 hover:underline disabled:opacity-50"
      >
        {pending ? "..." : "Revoke"}
      </button>
      {state.error && (
        <span className="text-xs text-red-600">{state.error}</span>
      )}
    </form>
  );
}
