"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  groups,
  groupMembers,
  invites,
  activityLog,
  users,
} from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import { generateToken, hashToken } from "@/lib/auth/tokens";
import {
  ForbiddenError,
  NotFoundError,
  getUserRole,
  requireGroupAdmin,
  requireGroupMember,
  requireGroupOwner,
} from "./permissions";
import {
  createGroupSchema,
  updateGroupSchema,
  inviteCreateSchema,
  acceptInviteSchema,
  memberIdSchema,
  groupIdSchema,
  formErrors,
  type ActionState,
} from "@/lib/validation/schemas";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function failure(e: unknown): ActionState {
  if (e instanceof ForbiddenError || e instanceof NotFoundError) {
    return { ok: false, error: e.message };
  }
  console.error("[groups.action]", e);
  return { ok: false, error: "Something went wrong. Try again." };
}

/* ------------------------------------------------------------------ */
/* Create / update / delete group                                      */
/* ------------------------------------------------------------------ */

export async function createGroupAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireUser();

  const parsed = createGroupSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    currency: formData.get("currency") || "INR",
    simplifyDebts: formData.get("simplifyDebts") !== "off",
  });
  if (!parsed.success) return formErrors(parsed.error.flatten());

  const { name, description, currency, simplifyDebts } = parsed.data;

  const groupId = await db.transaction(async (tx) => {
    const [g] = await tx
      .insert(groups)
      .values({
        name,
        description: description || null,
        currency,
        simplifyDebts,
        createdBy: user.id,
      })
      .returning({ id: groups.id });
    if (!g) throw new Error("insert failed");

    await tx.insert(groupMembers).values({
      groupId: g.id,
      userId: user.id,
      role: "owner",
    });

    await tx.insert(activityLog).values({
      kind: "group.created",
      actorId: user.id,
      groupId: g.id,
      payload: { name, currency },
    });

    return g.id;
  });

  revalidatePath("/groups");
  redirect(`/groups/${groupId}`);
}

export async function updateGroupAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const groupId = String(formData.get("groupId") ?? "");
    await requireGroupAdmin(groupId, user.id);

    const parsed = updateGroupSchema.safeParse({
      name: formData.get("name") || undefined,
      description: formData.get("description") ?? undefined,
      currency: formData.get("currency") || undefined,
      simplifyDebts: formData.has("simplifyDebts")
        ? formData.get("simplifyDebts") !== "off"
        : undefined,
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const patch: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) patch.name = parsed.data.name;
    if (parsed.data.description !== undefined)
      patch.description = parsed.data.description || null;
    if (parsed.data.currency !== undefined)
      patch.currency = parsed.data.currency;
    if (parsed.data.simplifyDebts !== undefined)
      patch.simplifyDebts = parsed.data.simplifyDebts;

    if (Object.keys(patch).length === 0) {
      return { ok: true, message: "Nothing to change" };
    }

    patch.updatedAt = new Date();

    await db.transaction(async (tx) => {
      await tx.update(groups).set(patch).where(eq(groups.id, groupId));
      await tx.insert(activityLog).values({
        kind: "group.updated",
        actorId: user.id,
        groupId,
        payload: { changes: patch },
      });
    });

    revalidatePath(`/groups/${groupId}`);
    revalidatePath("/groups");
    return { ok: true, message: "Saved" };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteGroupAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = groupIdSchema.safeParse({
      groupId: formData.get("groupId"),
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    await requireGroupOwner(parsed.data.groupId, user.id);

    await db.transaction(async (tx) => {
      await tx
        .update(groups)
        .set({ deletedAt: new Date() })
        .where(eq(groups.id, parsed.data.groupId));
      await tx.insert(activityLog).values({
        kind: "group.deleted",
        actorId: user.id,
        groupId: parsed.data.groupId,
      });
    });

    revalidatePath("/groups");
    redirect("/groups");
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
    return failure(e);
  }
}

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

export async function leaveGroupAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = groupIdSchema.safeParse({
      groupId: formData.get("groupId"),
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const role = await requireGroupMember(parsed.data.groupId, user.id);
    if (role === "owner") {
      return {
        ok: false,
        error:
          "You're the owner. Delete the group instead, or transfer ownership first.",
      };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(groupMembers)
        .set({ leftAt: new Date() })
        .where(
          and(
            eq(groupMembers.groupId, parsed.data.groupId),
            eq(groupMembers.userId, user.id)
          )
        );
      await tx.insert(activityLog).values({
        kind: "group.member_removed",
        actorId: user.id,
        groupId: parsed.data.groupId,
        targetUserId: user.id,
        payload: { self: true },
      });
    });

    revalidatePath("/groups");
    redirect("/groups");
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
    return failure(e);
  }
}

export async function removeMemberAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = memberIdSchema.safeParse({
      groupId: formData.get("groupId"),
      userId: formData.get("userId"),
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    await requireGroupAdmin(parsed.data.groupId, user.id);
    const targetRole = await getUserRole(parsed.data.groupId, parsed.data.userId);
    if (!targetRole) return { ok: false, error: "Already not in group" };
    if (targetRole === "owner") {
      return { ok: false, error: "Can't remove the owner" };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(groupMembers)
        .set({ leftAt: new Date() })
        .where(
          and(
            eq(groupMembers.groupId, parsed.data.groupId),
            eq(groupMembers.userId, parsed.data.userId)
          )
        );
      await tx.insert(activityLog).values({
        kind: "group.member_removed",
        actorId: user.id,
        groupId: parsed.data.groupId,
        targetUserId: parsed.data.userId,
      });
    });

    revalidatePath(`/groups/${parsed.data.groupId}/members`);
    return { ok: true, message: "Removed" };
  } catch (e) {
    return failure(e);
  }
}

/* ------------------------------------------------------------------ */
/* Invites                                                             */
/* ------------------------------------------------------------------ */

export type InviteLinkResult = ActionState & { link?: string };

export async function createInviteAction(
  _prev: InviteLinkResult,
  formData: FormData
): Promise<InviteLinkResult> {
  try {
    const user = await requireUser();
    const parsed = inviteCreateSchema.safeParse({
      groupId: formData.get("groupId"),
      email: formData.get("email") || "",
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    await requireGroupAdmin(parsed.data.groupId, user.id);

    const token = generateToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

    await db.insert(invites).values({
      groupId: parsed.data.groupId,
      invitedBy: user.id,
      email: parsed.data.email || null,
      tokenHash,
      expiresAt,
    });

    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const link = `${base}/invite/${token}`;

    revalidatePath(`/groups/${parsed.data.groupId}/settings`);
    return { ok: true, link, message: "Invite link created" };
  } catch (e) {
    return failure(e);
  }
}

export async function revokeInviteAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const inviteId = String(formData.get("inviteId") ?? "");
    if (!inviteId) return { ok: false, error: "Missing invite id" };

    const [invite] = await db
      .select({ groupId: invites.groupId, status: invites.status })
      .from(invites)
      .where(eq(invites.id, inviteId))
      .limit(1);
    if (!invite) return { ok: false, error: "Invite not found" };

    await requireGroupAdmin(invite.groupId, user.id);

    await db
      .update(invites)
      .set({ status: "revoked" })
      .where(eq(invites.id, inviteId));

    revalidatePath(`/groups/${invite.groupId}/settings`);
    return { ok: true, message: "Revoked" };
  } catch (e) {
    return failure(e);
  }
}

export async function acceptInviteAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = acceptInviteSchema.safeParse({
      token: formData.get("token"),
    });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const tokenHash = hashToken(parsed.data.token);

    const [row] = await db
      .select()
      .from(invites)
      .where(eq(invites.tokenHash, tokenHash))
      .limit(1);

    if (!row) return { ok: false, error: "This invite link is not valid." };
    if (row.status === "revoked") {
      return { ok: false, error: "This invite was revoked." };
    }
    if (row.status === "accepted") {
      redirect(`/groups/${row.groupId}`);
    }
    if (row.expiresAt.getTime() < Date.now()) {
      await db
        .update(invites)
        .set({ status: "expired" })
        .where(eq(invites.id, row.id));
      return { ok: false, error: "This invite link has expired." };
    }

    // If already a member, just redirect — no-op.
    const already = await getUserRole(row.groupId, user.id);
    if (already) redirect(`/groups/${row.groupId}`);

    await db.transaction(async (tx) => {
      // If they had left before, un-leave; otherwise insert fresh.
      const existing = await tx
        .select({ leftAt: groupMembers.leftAt })
        .from(groupMembers)
        .where(
          and(
            eq(groupMembers.groupId, row.groupId),
            eq(groupMembers.userId, user.id)
          )
        )
        .limit(1);

      if (existing[0]) {
        await tx
          .update(groupMembers)
          .set({ leftAt: null, joinedAt: new Date(), role: "member" })
          .where(
            and(
              eq(groupMembers.groupId, row.groupId),
              eq(groupMembers.userId, user.id)
            )
          );
      } else {
        await tx.insert(groupMembers).values({
          groupId: row.groupId,
          userId: user.id,
          role: "member",
        });
      }

      await tx
        .update(invites)
        .set({
          status: "accepted",
          acceptedBy: user.id,
          acceptedAt: new Date(),
        })
        .where(eq(invites.id, row.id));

      await tx.insert(activityLog).values({
        kind: "group.member_added",
        actorId: user.id,
        groupId: row.groupId,
        targetUserId: user.id,
        payload: { viaInvite: true },
      });
    });

    revalidatePath("/groups");
    redirect(`/groups/${row.groupId}`);
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
    return failure(e);
  }
}
