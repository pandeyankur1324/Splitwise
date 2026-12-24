"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createExpenseAction, createSettlementAction } from "@/lib/expenses/actions";
import { resolveParticipants, resolvePerson } from "@/lib/ai/resolve";
import type { Intent } from "@/lib/ai/intent";
import { idle } from "@/lib/validation/schemas";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/field";

type Person = { userId: string; name: string };
type GroupOpt = { id: string; name: string; currency: string };

type Props = {
  groups: GroupOpt[];
  membersByGroup: Record<string, Person[]>;
  meId: string;
  initialGroupId: string;
};

type SettleDraft = { fromUserId: string; toUserId: string; amount: string };

export function AddExpense({ groups, membersByGroup, meId, initialGroupId }: Props) {
  const [groupId, setGroupId] = useState(initialGroupId);
  const members = membersByGroup[groupId] ?? [];

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payerId, setPayerId] = useState(meId);
  const [selected, setSelected] = useState<string[]>(members.map((m) => m.userId));

  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [settle, setSettle] = useState<SettleDraft | null>(null);

  const [state, formAction] = useActionState(createExpenseAction, idle);

  function changeGroup(id: string) {
    setGroupId(id);
    const next = membersByGroup[id] ?? [];
    setSelected(next.map((m) => m.userId));
    setPayerId(next.some((m) => m.userId === meId) ? meId : (next[0]?.userId ?? ""));
    setSettle(null);
    setAiNote(null);
  }

  function toggle(userId: string) {
    setSelected((s) =>
      s.includes(userId) ? s.filter((x) => x !== userId) : [...s, userId]
    );
  }

  async function runAi(text: string) {
    const t = text.trim();
    if (!t) return;
    setAiBusy(true);
    setAiNote(null);
    setSettle(null);
    try {
      const res = await fetch("/api/ai/parse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: t, groupId }),
      });
      if (!res.ok) {
        setAiNote(
          res.status === 429
            ? "Too many AI requests this hour — fill the form manually."
            : "Couldn't parse that. Fill the form manually."
        );
        return;
      }
      const { intent } = (await res.json()) as { intent: Intent };
      applyIntent(intent);
    } catch {
      setAiNote("Network error. Fill the form manually.");
    } finally {
      setAiBusy(false);
    }
  }

  function applyIntent(intent: Intent) {
    if (intent.kind === "unknown") {
      setAiNote(intent.reason);
      return;
    }
    if (intent.kind === "expense") {
      const { userIds, unresolved } = resolveParticipants(
        intent.participants,
        members,
        meId
      );
      const payer = resolvePerson(intent.payer, members, meId) ?? meId;
      setAmount(intent.amount);
      setDescription(intent.description);
      setPayerId(payer);
      setSelected(userIds.length ? userIds : members.map((m) => m.userId));
      setAiNote(
        unresolved.length
          ? `Couldn't find: ${unresolved.join(", ")}. Check who's included below.`
          : "Check the details below, then tap Add expense."
      );
      return;
    }
    const from = resolvePerson(intent.fromName, members, meId);
    const to = resolvePerson(intent.toName, members, meId);
    if (!from || !to || from === to) {
      setAiNote("Couldn't tell who paid whom. Try \"nikhil ko 300 dede\".");
      return;
    }
    setSettle({ fromUserId: from, toUserId: to, amount: intent.amount });
  }

  if (groups.length === 0) {
    return (
      <div className="card text-sm text-neutral-500">
        Create or join a group first, then you can add expenses.
      </div>
    );
  }

  const nameOf = (id: string) => members.find((m) => m.userId === id)?.name ?? "?";

  return (
    <div className="flex flex-col gap-6">
      <section className="card flex flex-col gap-3">
        <p className="text-sm font-medium">Quick add</p>
        <p className="text-xs text-neutral-500">
          Try: <em>sbmai 500 baat do</em> · <em>nikhil and rithik mai 200 baat do</em> ·{" "}
          <em>nikhil ko 300 dede</em>
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void runAi(aiText);
          }}
        >
          <input
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            placeholder="Type or speak..."
            maxLength={500}
            className="min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-neutral-700 dark:bg-neutral-900"
          />
          <MicButton
            onResult={(t) => {
              setAiText(t);
              void runAi(t);
            }}
          />
          <button type="submit" disabled={aiBusy} className="btn-primary px-4 py-2">
            {aiBusy ? "..." : "Go"}
          </button>
        </form>
        {aiNote && <p className="text-sm text-amber-700 dark:text-amber-400">{aiNote}</p>}
        {settle && (
          <SettleConfirm
            key={`${settle.fromUserId}-${settle.toUserId}-${settle.amount}`}
            groupId={groupId}
            draft={settle}
            fromName={nameOf(settle.fromUserId)}
            toName={nameOf(settle.toUserId)}
            onDone={() => {
              setSettle(null);
              setAiText("");
            }}
          />
        )}
      </section>

      <form action={formAction} className="flex flex-col gap-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Group</span>
          <select
            name="groupId"
            value={groupId}
            onChange={(e) => changeGroup(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base dark:border-neutral-700 dark:bg-neutral-900"
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>

        <Field
          label="Description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={200}
          required
          error={state.fieldErrors?.description?.[0]}
        />
        <Field
          label="Amount"
          name="amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          required
          error={state.fieldErrors?.amount?.[0]}
        />

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Paid by</span>
          <select
            name="payerUserId"
            value={payerId}
            onChange={(e) => setPayerId(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base dark:border-neutral-700 dark:bg-neutral-900"
          >
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.userId === meId ? `${m.name} (you)` : m.name}
              </option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend className="mb-2 flex items-center justify-between text-sm font-medium">
            <span>Split equally between</span>
            <button
              type="button"
              className="text-xs text-brand-600 hover:underline"
              onClick={() =>
                setSelected(
                  selected.length === members.length ? [] : members.map((m) => m.userId)
                )
              }
            >
              {selected.length === members.length ? "Clear" : "Select all"}
            </button>
          </legend>
          <ul className="flex flex-col gap-2">
            {members.map((m) => (
              <li key={m.userId}>
                <label className="card flex cursor-pointer items-center gap-3 py-3">
                  <input
                    type="checkbox"
                    name="participantUserIds"
                    value={m.userId}
                    checked={selected.includes(m.userId)}
                    onChange={() => toggle(m.userId)}
                    className="h-5 w-5 accent-brand-500"
                  />
                  <span>{m.userId === meId ? `${m.name} (you)` : m.name}</span>
                </label>
              </li>
            ))}
          </ul>
          {state.fieldErrors?.participantUserIds?.[0] && (
            <p className="mt-1 text-sm text-red-600">
              {state.fieldErrors.participantUserIds[0]}
            </p>
          )}
        </fieldset>

        {state.error && !state.ok && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
        <SubmitButton pendingText="Adding...">Add expense</SubmitButton>
      </form>
    </div>
  );
}

function SettleConfirm({
  groupId,
  draft,
  fromName,
  toName,
  onDone,
}: {
  groupId: string;
  draft: SettleDraft;
  fromName: string;
  toName: string;
  onDone: () => void;
}) {
  const [state, action] = useActionState(createSettlementAction, idle);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!state.ok) return;
    const t = setTimeout(() => doneRef.current(), 1500);
    return () => clearTimeout(t);
  }, [state.ok]);

  return (
    <form action={action} className="rounded-xl bg-brand-500/10 p-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="fromUserId" value={draft.fromUserId} />
      <input type="hidden" name="toUserId" value={draft.toUserId} />
      <input type="hidden" name="amount" value={draft.amount} />
      <p className="mb-2 text-sm">
        Record settlement: <strong>{fromName}</strong> paid <strong>{toName}</strong>{" "}
        <strong>{draft.amount}</strong>
      </p>
      {state.ok ? (
        <p className="text-sm text-green-700 dark:text-green-400">Settled.</p>
      ) : (
        <>
          {state.error && <p className="mb-2 text-sm text-red-600">{state.error}</p>}
          <SubmitButton pendingText="Saving..." className="btn-primary w-full py-2">
            Confirm settlement
          </SubmitButton>
        </>
      )}
    </form>
  );
}

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function MicButton({ onResult }: { onResult: (text: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    setSupported(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);

  if (!supported) return null;

  function toggle() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript;
      if (text) onResult(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={listening ? "Stop listening" : "Speak"}
      className={[
        "btn-secondary px-3 py-2",
        listening ? "border-red-500 text-red-600" : "",
      ].join(" ")}
    >
      {listening ? "●" : "🎤"}
    </button>
  );
}
