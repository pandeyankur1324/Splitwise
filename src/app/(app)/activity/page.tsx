import { requireUser } from "@/lib/auth/current-user";
import { listActivityForUser } from "@/lib/activity/queries";
import { ActivityList } from "@/components/activity-list";

export const metadata = { title: "Activity — Splitwise" };

export default async function ActivityPage() {
  const user = await requireUser();
  const items = await listActivityForUser(user.id, 100);

  return (
    <main className="flex flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">Activity</h1>
      </header>
      <ActivityList items={items} />
    </main>
  );
}
