"use client";

type Person = { userId: string; name: string };
export type UiSplitType = "equal" | "exact" | "percent" | "share";

const TYPES: { value: UiSplitType; label: string }[] = [
  { value: "equal", label: "Equally" },
  { value: "exact", label: "Amounts" },
  { value: "percent", label: "%" },
  { value: "share", label: "Shares" },
];

type Props = {
  members: Person[];
  meId: string;
  amount: string;
  splitType: UiSplitType;
  onSplitType: (t: UiSplitType) => void;
  selected: string[];
  onSelected: (ids: string[]) => void;
  values: Record<string, string>;
  onValues: (v: Record<string, string>) => void;
  error?: string;
};

function hint(type: UiSplitType, amount: string, ids: string[], values: Record<string, string>) {
  const nums = ids.map((id) => Number(values[id] ?? "") || 0);
  const total = nums.reduce((a, b) => a + b, 0);
  if (type === "exact") {
    const left = (Number(amount) || 0) - total;
    if (Math.abs(left) < 0.005) return { text: "Amounts match the total", ok: true };
    return {
      text: left > 0 ? `${left.toFixed(2)} left to assign` : `${(-left).toFixed(2)} over the total`,
      ok: false,
    };
  }
  if (type === "percent") {
    const ok = Math.abs(total - 100) < 0.005;
    return { text: ok ? "Adds up to 100%" : `${total.toFixed(2)}% of 100%`, ok };
  }
  return null;
}

export function SplitEditor({
  members,
  meId,
  amount,
  splitType,
  onSplitType,
  selected,
  onSelected,
  values,
  onValues,
  error,
}: Props) {
  const label = (m: Person) => (m.userId === meId ? `${m.name} (you)` : m.name);
  const h = hint(splitType, amount, selected, values);
  const allSelected = selected.length === members.length;

  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium">
        <span>Split between</span>
        <button
          type="button"
          className="text-xs text-brand-600 hover:underline"
          onClick={() => onSelected(allSelected ? [] : members.map((m) => m.userId))}
        >
          {allSelected ? "Clear" : "Select all"}
        </button>
      </legend>

      <input type="hidden" name="splitType" value={splitType} />
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800">
        {TYPES.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => onSplitType(t.value)}
            aria-pressed={splitType === t.value}
            className={[
              "rounded-lg py-2 text-sm font-medium transition",
              splitType === t.value
                ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-950 dark:text-neutral-50"
                : "text-neutral-500",
            ].join(" ")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ul className="flex flex-col gap-2">
        {members.map((m) => {
          const on = selected.includes(m.userId);
          return (
            <li key={m.userId} className="card flex items-center gap-3 py-3">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  name="participantUserIds"
                  value={m.userId}
                  checked={on}
                  onChange={() =>
                    onSelected(
                      on ? selected.filter((x) => x !== m.userId) : [...selected, m.userId]
                    )
                  }
                  className="h-5 w-5 shrink-0 accent-brand-500"
                />
                <span className="truncate">{label(m)}</span>
              </label>
              {on && splitType !== "equal" && (
                <div className="flex shrink-0 items-center gap-1">
                  <input
                    name={`splitValue:${m.userId}`}
                    inputMode={splitType === "share" ? "numeric" : "decimal"}
                    value={values[m.userId] ?? ""}
                    onChange={(e) => onValues({ ...values, [m.userId]: e.target.value })}
                    placeholder={splitType === "share" ? "1" : "0"}
                    aria-label={`${m.name} ${splitType}`}
                    className="w-24 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-right text-base outline-none focus:border-brand-500 dark:border-neutral-700 dark:bg-neutral-900"
                  />
                  <span className="w-4 text-sm text-neutral-500">
                    {splitType === "percent" ? "%" : splitType === "share" ? "x" : ""}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {h && (
        <p
          className={[
            "mt-2 text-sm",
            h.ok ? "text-green-700 dark:text-green-400" : "text-amber-700 dark:text-amber-400",
          ].join(" ")}
        >
          {h.text}
        </p>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </fieldset>
  );
}
