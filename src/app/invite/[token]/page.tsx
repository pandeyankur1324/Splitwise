import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { invites, groups, users } from "@/db/schema";
import { hashToken } from "@/lib/auth/tokens";
import { currentUser } from "@/lib/auth/current-user";
import { AcceptInviteForm } from "./accept-form";

export const metadata = { title: "Join group — Splitwise" };

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await currentUser();

  const tokenHash = hashToken(token);
  const [row] = await db
    .select({
      invite: invites,
      groupName: groups.name,
      groupDescription: groups.description,
      inviterName: users.name,
    })
    .from(invites)
    .innerJoin(groups, eq(groups.id, invites.groupId))
    .innerJoin(users, eq(users.id, invites.invitedBy))
    .where(eq(invites.tokenHash, tokenHash))
    .limit(1);

  const invalid = !row;
  const expired =
    row && row.invite.expiresAt.getTime() < Date.now();
  const revoked = row?.invite.status === "revoked";
  const used = row?.invite.status === "accepted";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-500 text-2xl font-bold text-white shadow-lg">
        ₹
      </div>

      {invalid ? (
        <>
          <h1 className="text-xl font-bold">Invite not found</h1>
          <p className="text-neutral-500">
            Double-check the link, or ask whoever sent it for a new one.
          </p>
          <Link href="/" className="text-brand-600 hover:underline">
            Go to Splitwise
          </Link>
        </>
      ) : revoked ? (
        <>
          <h1 className="text-xl font-bold">Invite revoked</h1>
          <p className="text-neutral-500">
            This invite has been revoked by a group admin.
          </p>
        </>
      ) : expired ? (
        <>
          <h1 className="text-xl font-bold">Invite expired</h1>
          <p className="text-neutral-500">
            Ask whoever invited you to generate a fresh link.
          </p>
        </>
      ) : used ? (
        <>
          <h1 className="text-xl font-bold">Already used</h1>
          <p className="text-neutral-500">
            This invite link has already been accepted.
          </p>
          <Link href="/groups" className="text-brand-600 hover:underline">
            View your groups
          </Link>
        </>
      ) : (
        <>
          <div className="space-y-1">
            <p className="text-sm text-neutral-500">
              {row!.inviterName} invited you to join
            </p>
            <h1 className="text-2xl font-bold">{row!.groupName}</h1>
            {row!.groupDescription && (
              <p className="text-sm text-neutral-500">
                {row!.groupDescription}
              </p>
            )}
          </div>

          {user ? (
            <AcceptInviteForm token={token} />
          ) : (
            <div className="flex w-full flex-col gap-3">
              <p className="text-sm text-neutral-500">
                Log in or create an account to join.
              </p>
              <Link
                href={`/signup?next=${encodeURIComponent(`/invite/${token}`)}`}
                className="btn-primary"
              >
                Create account
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
                className="btn-secondary"
              >
                Log in
              </Link>
            </div>
          )}
        </>
      )}
    </main>
  );
}
