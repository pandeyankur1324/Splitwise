import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-500 text-3xl font-bold text-white shadow-lg">
        ₹
      </div>
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Splitwise</h1>
        <p className="text-neutral-600 dark:text-neutral-400">
          Share expenses with friends and groups — without the awkward money
          chat.
        </p>
      </div>

      <div className="flex w-full flex-col gap-3 pt-4">
        <Link href="/signup" className="btn-primary">
          Create account
        </Link>
        <Link href="/login" className="btn-secondary">
          Log in
        </Link>
      </div>

      <p className="pt-6 text-xs text-neutral-500">
        Phase 1 scaffold · Next.js · Neon Postgres
      </p>
    </main>
  );
}
