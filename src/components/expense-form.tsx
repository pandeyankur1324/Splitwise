"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createExpenseAction } from "@/lib/expenses/actions";
import { idle } from "@/lib/validation/schemas";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/field";
import { SplitEditor, type UiSplitType } from "@/components/split-editor";

type Person = { userId: string; name: string };
export type GroupOpt = { id: string; name: string; currency: string };

export type FormInitial = {
  mode: "group" | "people";
  /** "" = not chosen yet */
  groupId: string;
  description: string;
  amount: string;
  payerId: string;
  participantIds: string[];
};

type Props = {
  groups: GroupOpt[];
  membersByGroup: Record<string, Person[]>;
  /** Friends and people from your groups, excluding you. */
  people: Person[];
  meId: string;
  meName: string;
  initial: FormInitial;
  notes?: string[];
};

const SELECT =
  "w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base dark:border-neutral-700 dark:bg-neutral-900";

export function ExpenseForm({
  groups,
  membersByGroup,
  people,
  meId,
  meName,
  initial,
  notes = [],
}: Props) {
  const [state, formAction] = useActionState(createExpenseAction, idle);

  const [mode, setMode] = useState(initial.mode);
  const [groupId, setGroupId] = useState(initial.groupId);
  const [description, setDescription] = useState(initial.description);
  const [amount, setAmount] = useState(initial.amount);
  const [payerId, setPayerId] = useState(initial.payerId);
  const [selected, setSelected] = useState(initial.participantIds);
  const [splitType, setSplitType] = useState<UiSplitType>("equal");
  const [splitValues, setSplitValues] = useState<Record<string, string>>({});

  const me: Person = { userId: meId, name: meName };
  const peopleList = [me, ...people];
  const groupMembers = membersByGroup[groupId] ?? [];
  const members = mode === "group" ? groupMembers : peopleList;

  const payerOptions =
    mode === "group"
      ? groupMembers
      : peopleList.filter((p) => p.userId === meId || selected.includes(p.userId));
  const payer = payerOptions.some((p) => p.userId === payerId) ? payerId : meId;

  function resetSplit() {
    setSplitType("equal");
    setSplitValues({});
  }

  function switchMode(next: "group" | "people") {
    if (next === mode) return;
    setMode(next);
    resetSplit();
    if (next === "people") {
      setSelected([meId]);
    } else {
      const firstGroup = groupId || groups[0]?.id || "";
      setGroupId(firstGroup);
      setSelected((membersByGroup[firstGroup] ?? []).map((m) => m.userId));
    }
    setPayerId(meId);
  }

  function changeGroup(id: string) {
    setGroupId(id);
    setSelected((membersByGroup[id] ?? []).map((m) => m.userId));
    setPayerId(meId);
    resetSplit();
  }

  if (groups.length === 0 && people.length === 0) {
    return (
      <div className="card text-sm text-neutral-500">
        <p>Add a friend or create a group first, then you can add expenses.</p>
        <div className="mt-3 flex gap-4">
          <Link href="/friends" className="text-brand-600 hover:underline">
            Add a friend →
          </Link>
          <Link href="/groups/new" className="text-brand-600 hover:underline">
            Create a group →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {notes.length > 0 && (
        <ul className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      <div
        role="group"
        aria-label="Add to"
        className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800"
      >
        {(
          [
            ["group", "Group", groups.length === 0],
            ["people", "People", people.length === 0],
          ] as const
        ).map(([value, label, disabled]) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            aria-pressed={mode === value}
            onClick={() => switchMode(value)}
            className={[
              "rounded-lg py-2 text-sm font-medium transition disabled:opacity-40",
              mode === value
                ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-950 dark:text-neutral-50"
                : "text-neutral-500",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "group" ? (
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Group</span>
          <select
            name="groupId"
            value={groupId}
            required
            onChange={(e) => changeGroup(e.target.value)}
            className={SELECT}
          >
            {groupId === "" && <option value="">Choose a group…</option>}
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-xs text-neutral-500">
          Split with individual people, no group needed. Tick everyone who shares this expense.
        </p>
      )}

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
          value={payer}
          onChange={(e) => setPayerId(e.target.value)}
          className={SELECT}
        >
          {payerOptions.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.userId === meId ? `${m.name} (you)` : m.name}
            </option>
          ))}
        </select>
      </label>

      <SplitEditor
        members={members}
        meId={meId}
        amount={amount}
        splitType={splitType}
        onSplitType={setSplitType}
        selected={selected}
        onSelected={setSelected}
        values={splitValues}
        onValues={setSplitValues}
        error={state.fieldErrors?.participantUserIds?.[0]}
      />

      {state.error && !state.ok && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      <SubmitButton pendingText="Adding...">Add expense</SubmitButton>
    </form>
  );
}
