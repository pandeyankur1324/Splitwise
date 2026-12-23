import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getGroup, listGroupInvites } from "@/lib/groups/queries";
import { getUserRole } from "@/lib/groups/permissions";
import { EditGroupForm } from "./edit-group-form";
import { InviteSection } from "./invite-section";
import { DangerZone } from "./danger-zone";

export default async function GroupSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const role = await getUserRole(id, user.id);
  if (!role || role === "member") notFound();

  const group = await getGroup(id);
  if (!group) notFound();

  const pendingInvites = await listGroupInvites(id);

  return (
    <main className="flex flex-col gap-6 p-6">
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Group details
        </h2>
        <EditGroupForm
          groupId={id}
          defaultName={group.name}
          defaultDescription={group.description ?? ""}
          defaultCurrency={group.currency}
          defaultSimplify={group.simplifyDebts}
        />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Invite people
        </h2>
        <InviteSection groupId={id} pendingInvites={pendingInvites} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Danger zone
        </h2>
        <DangerZone groupId={id} isOwner={role === "owner"} />
      </section>
    </main>
  );
}
