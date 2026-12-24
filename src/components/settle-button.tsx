"use client";

import { useActionState } from "react";
import { createSettlementAction } from "@/lib/expenses/actions";
import { idle } from "@/lib/validation/schemas";
import { SubmitButton } from "@/components/submit-button";
import { fromMinor } from "@/lib/money";

/** Records a payment. Omit `groupId` to record it between friends, outside any group. */
export function SettleButton({
  groupId,
  fromUserId,
  toUserId,
  amountMinor,
  label = "Record payment",
}: {
  groupId?: string;
  fromUserId: string;
  toUserId: string;
  amountMinor: string;
  label?: string;
}) {
  const [state, action] = useActionState(createSettlementAction, idle);
  return (
    <form action={action} className="mt-2">
      {groupId && <input type="hidden" name="groupId" value={groupId} />}
      <input type="hidden" name="fromUserId" value={fromUserId} />
      <input type="hidden" name="toUserId" value={toUserId} />
      <input type="hidden" name="amount" value={fromMinor(BigInt(amountMinor))} />
      {state.error && <p className="mb-1 text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="mb-1 text-sm text-green-700 dark:text-green-400">Recorded.</p>}
      <SubmitButton pendingText="Saving..." className="btn-secondary w-full py-2 text-sm">
        {label}
      </SubmitButton>
    </form>
  );
}
