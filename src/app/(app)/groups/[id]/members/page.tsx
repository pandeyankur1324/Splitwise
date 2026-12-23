import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getUserRole } from "@/lib/groups/permissions";
import { listGroupMembers } from "@/lib/groups/queries";
import { RemoveMemberButton } from "./remove-member-button";

export default async function GroupMembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const myRole = await getUserRole(id, user.id);
  if (!myRole) notFound();

  const members = await listGroupMembers(id);
  const canManage = myRole !== "member";

  return (
    <main className="flex flex-col gap-4 p-6">
      <header className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {members.length} {members.length === 1 ? "member" : "members"}
        </h2>
      </header>

      <ul className="flex flex-col gap-2">
        {members.map((m) => (
          <li key={m.userId} className="card flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/15 font-semibold text-brand-700 dark:text-brand-500">
                {m.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {m.name}
                  {m.userId === user.id && (
                    <span className="ml-2 text-xs text-neutral-500">(you)</span>
                  )}
                </p>
                <p className="truncate text-xs text-neutral-500">{m.email}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={[
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  m.role === "owner"
                    ? "bg-amber-500/20 text-amber-700 dark:text-amber-400"
                    : m.role === "admin"
                    ? "bg-blue-500/20 text-blue-700 dark:text-blue-400"
                    : "bg-neutral-500/20 text-neutral-700 dark:text-neutral-400",
                ].join(" ")}
              >
                {m.role}
              </span>
              {canManage && m.userId !== user.id && m.role !== "owner" && (
                <RemoveMemberButton groupId={id} userId={m.userId} />
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="text-xs text-neutral-500">
        Add members by sending them an invite link from the Settings tab.
      </p>
    </main>
  );
}
