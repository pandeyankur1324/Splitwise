/**
 * Email transport.
 *
 * Phase 2: dev fallback that logs to the server console — good enough to
 * let a developer click reset links locally. Resend wiring comes later.
 */

type SendArgs = {
  to: string;
  subject: string;
  text: string;
};

export async function sendMail({ to, subject, text }: SendArgs): Promise<void> {
  // In production we'll replace this with a Resend call.
  console.log(
    `[email] to=${to}\n[email] subject=${subject}\n[email] body:\n${text}\n`
  );
}

export function buildResetUrl(token: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const url = new URL("/reset", base);
  url.searchParams.set("token", token);
  return url.toString();
}
