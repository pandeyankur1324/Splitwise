import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Sign up — Splitwise" };

export default function SignupPage() {
  return (
    <main className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Create your account</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          Track shared expenses — no more math over text.
        </p>
      </div>
      <SignupForm />
      <p className="text-sm">
        Already have an account?{" "}
        <Link href="/login" className="text-brand-600 hover:underline">
          Log in
        </Link>
      </p>
    </main>
  );
}
