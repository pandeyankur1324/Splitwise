import Link from "next/link";

export function PeopleNav({ active }: { active: "groups" | "friends" }) {
  const base = "rounded-lg py-2 text-center text-sm font-medium transition";
  const on = "bg-white text-neutral-900 shadow-sm dark:bg-neutral-950 dark:text-neutral-50";
  const off = "text-neutral-500";
  return (
    <nav
      aria-label="People"
      className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800"
    >
      <Link
        href="/groups"
        aria-current={active === "groups" ? "page" : undefined}
        className={`${base} ${active === "groups" ? on : off}`}
      >
        Groups
      </Link>
      <Link
        href="/friends"
        aria-current={active === "friends" ? "page" : undefined}
        className={`${base} ${active === "friends" ? on : off}`}
      >
        Friends
      </Link>
    </nav>
  );
}
