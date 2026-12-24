import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { loadDirectory } from "@/lib/people/directory";
import { ExpenseForm } from "@/components/expense-form";

export const metadata = { title: "Add expense — Splitwise" };

export default async function AddPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string; mode?: string; with?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const { groups, membersByGroup, people } = await loadDirectory(user.id);

  const groupId = groups.find((g) => g.id === sp.group)?.id;
  const withId = people.find((p) => p.userId === sp.with)?.userId;
  const mode: "group" | "people" =
    groupId ? "group" : withId || sp.mode === "people" || groups.length === 0 ? "people" : "group";

  const firstGroup = groupId ?? groups[0]?.id ?? "";
  const initial =
    mode === "group"
      ? {
          mode,
          groupId: firstGroup,
          participantIds: (membersByGroup[firstGroup] ?? []).map((m) => m.userId),
        }
      : {
          mode,
          groupId: "",
          participantIds: withId ? [user.id, withId] : [user.id],
        };

  return (
    <main className="flex flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">Add expense</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Prefer typing or speaking? Use Quick add on{" "}
          <Link href="/home" className="text-brand-600 hover:underline">
            Home
          </Link>
          .
        </p>
      </header>
      <ExpenseForm
        groups={groups}
        membersByGroup={membersByGroup}
        people={people}
        meId={user.id}
        meName={user.name}
        initial={{
          description: "",
          amount: "",
          payerId: user.id,
          ...initial,
        }}
      />
    </main>
  );
}
