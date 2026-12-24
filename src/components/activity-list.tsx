import Link from "next/link";
import type { ActivityItem } from "@/lib/activity/queries";
import { describeActivity, timeAgo } from "@/lib/activity/describe";

export function ActivityList({ items }: { items: ActivityItem[] }) {
  if (items.length === 0) {
    return (
      <div className="card text-sm text-neutral-500">
        Nothing to show yet. Expense events will appear here.
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((a) => {
        const href =
          a.expenseId && a.kind !== "expense.deleted"
            ? a.groupId
              ? `/groups/${a.groupId}/expenses/${a.expenseId}`
              : `/expenses/${a.expenseId}`
            : a.groupId
              ? `/groups/${a.groupId}`
              : a.kind.startsWith("friendship") || a.kind.startsWith("settlement")
                ? "/friends"
                : null;
        const body = (
          <>
            <p className="text-sm">{describeActivity(a)}</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              {a.groupName ? `${a.groupName} · ` : ""}
              {timeAgo(a.createdAt)}
            </p>
          </>
        );
        return (
          <li key={a.id}>
            {href ? (
              <Link
                href={href}
                className="card block hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                {body}
              </Link>
            ) : (
              <div className="card">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
