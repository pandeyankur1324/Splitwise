import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getGroup } from "@/lib/groups/queries";
import { getUserRole } from "@/lib/groups/permissions";
import { GroupTabs } from "./group-tabs";

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const group = await getGroup(id);
  if (!group) notFound();

  const role = await getUserRole(id, user.id);
  if (!role) notFound();

  return (
    <div className="flex flex-col">
      <header className="border-b border-neutral-200 bg-white px-6 pb-3 pt-6 dark:border-neutral-800 dark:bg-neutral-950">
        <Link
          href="/groups"
          className="mb-2 inline-block text-sm text-neutral-500 hover:underline"
        >
          ← Groups
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-lg font-bold text-brand-700 dark:text-brand-500">
            {group.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{group.name}</h1>
            {group.description && (
              <p className="truncate text-xs text-neutral-500">
                {group.description}
              </p>
            )}
          </div>
        </div>
        <GroupTabs groupId={id} canSettings={role !== "member"} />
      </header>
      {children}
    </div>
  );
}
