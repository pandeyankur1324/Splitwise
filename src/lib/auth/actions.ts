"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  users,
  passwordResets,
  activityLog,
} from "@/db/schema";
import {
  signupSchema,
  loginSchema,
  forgotSchema,
  resetSchema,
  formErrors,
  type ActionState,
} from "@/lib/validation/schemas";
import { hashPassword, verifyPassword } from "./password";
import {
  createSession,
  destroyCurrentSession,
  destroyAllSessionsForUser,
} from "./session";
import { generateToken, hashToken } from "./tokens";
import { rateLimit } from "./rate-limit";
import { buildResetUrl, sendMail } from "./email";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

async function clientKey(prefix: string, extra?: string): Promise<string> {
  const hdrs = await headers();
  const ip =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    "local";
  return extra ? `${prefix}:${ip}:${extra}` : `${prefix}:${ip}`;
}

/* ------------------------------------------------------------------ */
/* Signup                                                              */
/* ------------------------------------------------------------------ */

export async function signupAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const rl = rateLimit(await clientKey("signup"), 10, 60 * 60 * 1000);
  if (!rl.ok) {
    return {
      ok: false,
      error: `Too many sign-up attempts. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return formErrors(parsed.error.flatten());

  const { name, email, password } = parsed.data;

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  if (existing.length > 0) {
    return {
      ok: false,
      fieldErrors: { email: ["An account with that email already exists"] },
    };
  }

  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(users)
    .values({ name, email, passwordHash })
    .returning({ id: users.id });

  if (!created) return { ok: false, error: "Could not create account" };

  await db.insert(activityLog).values({
    kind: "user.joined",
    actorId: created.id,
    payload: { email },
  });

  await createSession(created.id);
  redirect(safeNext(formData.get("next")));
}

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

function safeNext(raw: FormDataEntryValue | null): string {
  const v = typeof raw === "string" ? raw : "";
  // Only allow in-app paths — prevents open redirect.
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  return "/home";
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return formErrors(parsed.error.flatten());

  const { email, password } = parsed.data;

  const rl = rateLimit(await clientKey("login", email), 8, 15 * 60 * 1000);
  if (!rl.ok) {
    return {
      ok: false,
      error: `Too many attempts. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  const [found] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);

  const okPassword = found
    ? await verifyPassword(found.passwordHash, password)
    : // Still run a verify to keep response time similar on unknown emails.
      await verifyPassword(
        "$argon2id$v=19$m=19456,t=2,p=1$aaaaaaaaaaaaaaaa$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        password
      );

  if (!found || !okPassword) {
    return { ok: false, error: "Wrong email or password" };
  }

  await createSession(found.id);
  redirect(safeNext(formData.get("next")));
}

/* ------------------------------------------------------------------ */
/* Logout                                                              */
/* ------------------------------------------------------------------ */

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect("/login");
}

/* ------------------------------------------------------------------ */
/* Password reset — request                                            */
/* ------------------------------------------------------------------ */

export async function forgotAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const rl = rateLimit(await clientKey("forgot"), 5, 60 * 60 * 1000);
  if (!rl.ok) {
    return {
      ok: false,
      error: `Too many reset requests. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  const parsed = forgotSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return formErrors(parsed.error.flatten());

  const { email } = parsed.data;

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);

  if (user) {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await db.insert(passwordResets).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt,
    });
    await sendMail({
      to: email,
      subject: "Reset your Splitwise password",
      text: `Click this link to reset your password (valid for 1 hour):\n\n${buildResetUrl(token)}\n\nIf you didn't request this, you can ignore this email.`,
    });
  }

  // Always report the same thing — don't leak whether the address exists.
  return {
    ok: true,
    message:
      "If an account exists for that email, we've sent a reset link. Check your inbox.",
  };
}

/* ------------------------------------------------------------------ */
/* Password reset — complete                                           */
/* ------------------------------------------------------------------ */

export async function resetAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) return formErrors(parsed.error.flatten());

  const { token, password } = parsed.data;
  const tokenHash = hashToken(token);

  const [row] = await db
    .select({
      id: passwordResets.id,
      userId: passwordResets.userId,
      expiresAt: passwordResets.expiresAt,
      usedAt: passwordResets.usedAt,
    })
    .from(passwordResets)
    .where(eq(passwordResets.tokenHash, tokenHash))
    .limit(1);

  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: "This reset link is invalid or has expired." };
  }

  const passwordHash = await hashPassword(password);

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, row.userId));
    await tx
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(eq(passwordResets.id, row.id));
  });

  // Invalidate all other sessions for safety.
  await destroyAllSessionsForUser(row.userId);
  await createSession(row.userId);
  redirect("/home");
}
