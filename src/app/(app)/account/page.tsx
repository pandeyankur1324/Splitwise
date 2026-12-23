import { requireUser } from "@/lib/auth/current-user";
import { logoutAction } from "@/lib/auth/actions";

export const metadata = { title: "Account — Splitwise" };

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <main className="flex flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">Account</h1>
      </header>

      <section className="card">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-xl font-bold text-white">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="truncate text-sm text-neutral-500">{user.email}</p>
          </div>
        </div>
      </section>

      <section className="card space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-neutral-500">Default currency</span>
          <span className="font-medium">{user.defaultCurrency}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-500">Joined</span>
          <span className="font-medium">
            {new Date(user.createdAt).toLocaleDateString()}
          </span>
        </div>
      </section>

      <form action={logoutAction}>
        <button type="submit" className="btn-secondary w-full">
          Log out
        </button>
      </form>
    </main>
  );
}
