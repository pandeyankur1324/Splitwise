import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Set new password — Splitwise" };

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <main className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-bold">Invalid reset link</h1>
        <p className="text-neutral-600 dark:text-neutral-400">
          This link is missing a token. Request a new one.
        </p>
        <Link href="/forgot" className="text-brand-600 hover:underline">
          Request a reset link
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Set a new password</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          Pick something at least 8 characters long.
        </p>
      </div>
      <ResetForm token={token} />
    </main>
  );
}
