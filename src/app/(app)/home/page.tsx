import { requireUser } from "@/lib/auth/current-user";

export const metadata = { title: "Home — Splitwise" };

export default async function HomePage() {
  const user = await requireUser();
  return (
    <main className="flex flex-col gap-6 p-6">
      <header>
        <p className="text-sm text-neutral-500">Hi {user.name.split(" ")[0]} 👋</p>
        <h1 className="mt-1 text-2xl font-bold">Your balance</h1>
      </header>

      <section className="card">
        <p className="text-sm text-neutral-500">Overall</p>
        <p className="mt-1 text-3xl font-bold text-neutral-400">₹0.00</p>
        <p className="mt-2 text-sm text-neutral-500">
          No activity yet. Create a group or add an expense to get started.
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="card">
          <p className="text-xs text-neutral-500">You are owed</p>
          <p className="mt-1 text-xl font-semibold text-green-600">₹0.00</p>
        </div>
        <div className="card">
          <p className="text-xs text-neutral-500">You owe</p>
          <p className="mt-1 text-xl font-semibold text-red-600">₹0.00</p>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium text-neutral-600 dark:text-neutral-400">
          Recent activity
        </h2>
        <div className="card text-sm text-neutral-500">
          Activity will show up here once you add expenses.
        </div>
      </section>
    </main>
  );
}
