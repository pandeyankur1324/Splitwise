import { formatMoney } from "@/lib/money";
import type { ActivityItem } from "./queries";

function amountOf(payload: Record<string, unknown>, key = "amountMinor"): string | null {
  const v = payload[key];
  if (typeof v !== "string" || !/^\d+$/.test(v)) return null;
  return formatMoney(BigInt(v));
}

export function timeAgo(d: Date, now = new Date()): string {
  const s = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function describeActivity(a: ActivityItem): string {
  const who = a.actorName ?? "Someone";
  const what = a.expenseDescription ? `"${a.expenseDescription}"` : "an expense";
  const amt = amountOf(a.payload);

  switch (a.kind) {
    case "expense.created":
      return `${who} added ${what}${amt ? ` (${amt})` : ""}`;
    case "expense.updated":
      return `${who} edited ${what}`;
    case "expense.deleted":
      return `${who} deleted ${what}`;
    case "expense.restored":
      return `${who} restored ${what}`;
    case "settlement.created":
      return `${who} recorded a payment${a.targetName ? ` to ${a.targetName}` : ""}${amt ? ` of ${amt}` : ""}`;
    case "settlement.updated":
      return `${who} edited a payment`;
    case "settlement.deleted":
      return `${who} deleted a payment`;
    case "comment.created":
      return `${who} commented on ${what}`;
    case "comment.updated":
      return `${who} edited a comment on ${what}`;
    case "comment.deleted":
      return `${who} deleted a comment on ${what}`;
    case "friendship.created":
      return `${who} added ${a.targetName ?? "someone"} as a friend`;
    case "friendship.removed":
      return `${who} removed ${a.targetName ?? "a friend"} from friends`;
    case "group.created":
      return `${who} created the group`;
    case "group.updated":
      return `${who} updated the group`;
    case "group.deleted":
      return `${who} deleted the group`;
    case "group.member_added":
      return `${who} added ${a.targetName ?? "a member"}`;
    case "group.member_removed":
      return `${who} removed ${a.targetName ?? "a member"}`;
    case "group.member_role_changed":
      return `${who} changed ${a.targetName ?? "a member"}'s role`;
    default:
      return `${who} · ${a.kind}`;
  }
}
