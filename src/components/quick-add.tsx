"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createSettlementAction } from "@/lib/expenses/actions";
import { idle } from "@/lib/validation/schemas";
import type { Intent } from "@/lib/ai/intent";
import {
  draftFromExpense,
  draftFromSettlement,
  type Directory,
  type ExpenseDraft,
} from "@/lib/ai/draft";
import { ExpenseForm, type GroupOpt } from "@/components/expense-form";
import { MicButton } from "@/components/mic-button";
import { SubmitButton } from "@/components/submit-button";

type Person = { userId: string; name: string };

type Props = {
  groups: GroupOpt[];
  membersByGroup: Record<string, Person[]>;
  people: Person[];
  meId: string;
  meName: string;
};

type SettleState = {
  fromUserId: string;
  toUserId: string;
  amount: string;
  groupId: string | null;
  eligibleGroupIds: string[];
};

export function QuickAdd({ groups, membersByGroup, people, meId, meName }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [expense, setExpense] = useState<ExpenseDraft | null>(null);
  const [settle, setSettle] = useState<SettleState | null>(null);
  const [nonce, setNonce] = useState(0);

  const dir: Directory = { meId, meName, groups, membersByGroup, people };

  function clear() {
    setExpense(null);
    setSettle(null);
    setNote(null);
  }

  async function run(input: string) {
    const t = input.trim();
    if (!t) return;
    setBusy(true);
    clear();
    try {
      const res = await fetch("/api/ai/parse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: t }),
      });
      if (!res.ok) {
        setNote(
          res.status === 429
            ? "Too many quick-add requests this hour. Use + to add it manually."
            : "Couldn't parse that. Use + to add it manually."
        );
        return;
      }
      const { intent } = (await res.json()) as { intent: Intent };
      apply(intent);
    } catch {
      setNote("Network error. Try again, or use + to add it manually.");
    } finally {
      setBusy(false);
    }
  }

  function apply(intent: Intent) {
    if (intent.kind === "unknown") {
      setNote(intent.reason);
      return;
    }
    if (intent.kind === "expense") {
      setExpense(draftFromExpense(intent, dir));
      setNonce((n) => n + 1);
      return;
    }
    const d = draftFromSettlement(intent, dir);
    if (!d.ok) {
      setNote(d.error);
      return;
    }
    setSettle(d);
    setNonce((n) => n + 1);
  }

  const nameOf = (id: string) =>
    id === meId ? "You" : (people.find((p) => p.userId === id)?.name ?? "?");

  return (
    <section className="card flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium">Quick add</p>
        <p className="mt-0.5 text-xs text-neutral-500">
          Try <em>500 split with everyone in goa group</em>,{" "}
          <em>split 200 between rithik, kartikey &amp; me</em> or <em>nikhil ko 300 dede</em>
        </p>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(text);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or speak…"
          maxLength={500}
          aria-label="Describe an expense"
          className="min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-neutral-700 dark:bg-neutral-900"
        />
        <MicButton
          onResult={(t) => {
            setText(t);
            void run(t);
          }}
        />
        <button type="submit" disabled={busy} className="btn-primary px-4 py-2">
          {busy ? "…" : "Go"}
        </button>
      </form>

      {note && <p className="text-sm text-amber-700 dark:text-amber-400">{note}</p>}

      {expense && (
        <div className="flex flex-col gap-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Review and confirm</p>
            <button
              type="button"
              onClick={() => {
                clear();
                setText("");
              }}
              className="text-xs text-neutral-500 hover:underline"
            >
              Cancel
            </button>
          </div>
          <ExpenseForm
            key={nonce}
            groups={groups}
            membersByGroup={membersByGroup}
            people={people}
            meId={meId}
            meName={meName}
            notes={expense.notes}
            initial={{
              mode: expense.mode,
              groupId: expense.groupId,
              description: expense.description,
              amount: expense.amount,
              payerId: expense.payerId,
              participantIds: expense.participantIds,
            }}
          />
        </div>
      )}

      {settle && (
        <SettleConfirm
          key={nonce}
          draft={settle}
          groups={groups}
          fromName={nameOf(settle.fromUserId)}
          toName={nameOf(settle.toUserId)}
          onDone={() => {
            clear();
            setText("");
          }}
        />
      )}
    </section>
  );
}

function SettleConfirm({
  draft,
  groups,
  fromName,
  toName,
  onDone,
}: {
  draft: SettleState;
  groups: GroupOpt[];
  fromName: string;
  toName: string;
  onDone: () => void;
}) {
  const [state, action] = useActionState(createSettlementAction, idle);
  const [groupId, setGroupId] = useState(draft.groupId ?? "");
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!state.ok) return;
    const t = setTimeout(() => doneRef.current(), 1500);
    return () => clearTimeout(t);
  }, [state.ok]);

  const eligible = groups.filter((g) => draft.eligibleGroupIds.includes(g.id));

  return (
    <form action={action} className="rounded-xl bg-brand-500/10 p-3">
      {groupId && <input type="hidden" name="groupId" value={groupId} />}
      <input type="hidden" name="fromUserId" value={draft.fromUserId} />
      <input type="hidden" name="toUserId" value={draft.toUserId} />
      <input type="hidden" name="amount" value={draft.amount} />
      <p className="mb-2 text-sm">
        Record payment: <strong>{fromName}</strong> paid <strong>{toName}</strong>{" "}
        <strong>{draft.amount}</strong>
      </p>
      {eligible.length > 0 && (
        <label className="mb-2 block text-sm">
          <span className="mb-1 block text-xs text-neutral-500">Settle in</span>
          <select
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base dark:border-neutral-700 dark:bg-neutral-900"
          >
            <option value="">Between friends (no group)</option>
            {eligible.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {state.ok ? (
        <p className="text-sm text-green-700 dark:text-green-400">Recorded.</p>
      ) : (
        <>
          {state.error && <p className="mb-2 text-sm text-red-600">{state.error}</p>}
          <SubmitButton pendingText="Saving…" className="btn-primary w-full py-2">
            Confirm payment
          </SubmitButton>
        </>
      )}
    </form>
  );
}
