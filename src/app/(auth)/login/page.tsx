import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata = { title: "Log in — Splitwise" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          Log in to pick up where you left off.
        </p>
      </div>
      <LoginForm />
      <div className="flex justify-between text-sm">
        <Link href="/forgot" className="text-brand-600 hover:underline">
          Forgot password?
        </Link>
        <Link href="/signup" className="text-brand-600 hover:underline">
          Create account
        </Link>
      </div>
    </main>
  );
}
