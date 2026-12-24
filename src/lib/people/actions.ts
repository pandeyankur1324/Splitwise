"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db/client";
import { activityLog, friendships, users } from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import { rateLimit } from "@/lib/auth/rate-limit";
import {
  addFriendSchema,
  friendIdSchema,
  formErrors,
  type ActionState,
} from "@/lib/validation/schemas";

function canonical(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function addFriendAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = addFriendSchema.safeParse({ email: formData.get("email") });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    // Limits how fast someone can probe which emails have accounts.
    const rl = rateLimit(`friend:${user.id}`, 30, 60 * 60 * 1000);
    if (!rl.ok) return { ok: false, error: "Too many attempts. Try again later." };

    const [other] = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);
    if (!other) {
      return {
        ok: false,
        error: "No account with that email yet. Ask them to sign up, then add them.",
      };
    }
    if (other.id === user.id) return { ok: false, error: "That's your own email" };

    const [a, b] = canonical(user.id, other.id);
    const inserted = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(friendships)
        .values({ userAId: a, userBId: b })
        .onConflictDoNothing()
        .returning({ a: friendships.userAId });
      if (rows.length === 0) return false;
      await tx.insert(activityLog).values({
        kind: "friendship.created",
        actorId: user.id,
        targetUserId: other.id,
      });
      return true;
    });

    revalidatePath("/friends");
    revalidatePath("/add");
    revalidatePath("/activity");
    return {
      ok: true,
      message: inserted ? `Added ${other.name}` : `${other.name} is already your friend`,
    };
  } catch (e) {
    console.error("[friend.action]", e);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

export async function removeFriendAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = friendIdSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) return formErrors(parsed.error.flatten());

    const other = parsed.data.userId;
    await db.transaction(async (tx) => {
      const removed = await tx
        .delete(friendships)
        .where(
          or(
            and(eq(friendships.userAId, user.id), eq(friendships.userBId, other)),
            and(eq(friendships.userAId, other), eq(friendships.userBId, user.id))
          )
        )
        .returning({ a: friendships.userAId });
      if (removed.length > 0) {
        await tx.insert(activityLog).values({
          kind: "friendship.removed",
          actorId: user.id,
          targetUserId: other,
        });
      }
    });
  } catch (e) {
    console.error("[friend.action]", e);
    return { ok: false, error: "Something went wrong. Try again." };
  }

  // Redirect instead of returning: re-rendering the friend's page would 404 now that they're gone.
  revalidatePath("/friends");
  revalidatePath("/add");
  redirect("/friends");
}
