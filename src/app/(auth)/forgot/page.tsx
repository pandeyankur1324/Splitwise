import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata = { title: "Forgot password — Splitwise" };

export default function ForgotPage() {
  return (
    <main className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          Enter your email and we&apos;ll send a reset link.
        </p>
      </div>
      <ForgotForm />
      <Link href="/login" className="text-sm text-brand-600 hover:underline">
        Back to login
      </Link>
    </main>
  );
}
