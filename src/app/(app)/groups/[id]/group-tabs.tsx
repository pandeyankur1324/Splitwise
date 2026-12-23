"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = { href: string; label: string };

export function GroupTabs({
  groupId,
  canSettings,
}: {
  groupId: string;
  canSettings: boolean;
}) {
  const pathname = usePathname();
  const tabs: Tab[] = [
    { href: `/groups/${groupId}`, label: "Expenses" },
    { href: `/groups/${groupId}/balances`, label: "Balances" },
    { href: `/groups/${groupId}/members`, label: "Members" },
  ];
  if (canSettings) {
    tabs.push({ href: `/groups/${groupId}/settings`, label: "Settings" });
  }

  return (
    <nav className="mt-4 flex gap-1 overflow-x-auto">
      {tabs.map((t) => {
        const active =
          t.href === `/groups/${groupId}`
            ? pathname === t.href
            : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={[
              "shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition",
              active
                ? "bg-brand-500 text-white"
                : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800",
            ].join(" ")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
