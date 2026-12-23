import Link from "next/link";
import { NewGroupForm } from "./new-group-form";

export const metadata = { title: "New group — Splitwise" };

export default function NewGroupPage() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <header className="flex items-center gap-3">
        <Link
          href="/groups"
          className="text-sm text-neutral-500 hover:underline"
        >
          ← Groups
        </Link>
      </header>
      <h1 className="text-2xl font-bold">New group</h1>
      <NewGroupForm />
    </main>
  );
}
