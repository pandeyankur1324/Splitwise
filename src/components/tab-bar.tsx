"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = {
  href: string;
  /** Other path prefixes that should light this tab up. */
  also?: string[];
  label: string;
  icon: React.ReactNode;
};

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-6 w-6"
    >
      <path d={d} />
    </svg>
  );
}

const TABS: Tab[] = [
  {
    href: "/home",
    label: "Home",
    icon: <Icon d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V10.5Z" />,
  },
  {
    href: "/groups",
    also: ["/friends", "/expenses"],
    label: "People",
    icon: <Icon d="M17 20h5v-2a4 4 0 0 0-3-3.87M9 20H3v-2a4 4 0 0 1 3-3.87m3-6a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8 0a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  },
  {
    href: "/activity",
    label: "Activity",
    icon: <Icon d="M3 12h4l3-8 4 16 3-8h4" />,
  },
  {
    href: "/account",
    label: "You",
    icon: <Icon d="M20 21a8 8 0 1 0-16 0M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Primary"
      className="sticky bottom-0 z-20 border-t border-neutral-200 bg-white/90 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="relative mx-auto grid max-w-md grid-cols-5 items-end">
        {TABS.slice(0, 2).map((t) => (
          <TabItem key={t.href} tab={t} active={isActive(pathname, t)} />
        ))}
        <li className="flex justify-center">
          <Link
            href="/add"
            className="relative -top-5 flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-white shadow-lg ring-4 ring-white dark:ring-neutral-950"
            aria-label="Add expense"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-7 w-7"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
        </li>
        {TABS.slice(2).map((t) => (
          <TabItem key={t.href} tab={t} active={isActive(pathname, t)} />
        ))}
      </ul>
    </nav>
  );
}

function TabItem({ tab, active }: { tab: Tab; active: boolean }) {
  return (
    <li>
      <Link
        href={tab.href}
        className={[
          "flex flex-col items-center gap-0.5 py-2 text-xs transition",
          active
            ? "text-brand-600 dark:text-brand-500"
            : "text-neutral-500 dark:text-neutral-400",
        ].join(" ")}
      >
        {tab.icon}
        <span>{tab.label}</span>
      </Link>
    </li>
  );
}

function isActive(pathname: string, tab: Tab): boolean {
  if (tab.href === "/home") return pathname === "/home";
  return [tab.href, ...(tab.also ?? [])].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}
