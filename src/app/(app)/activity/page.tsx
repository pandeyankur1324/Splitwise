export const metadata = { title: "Activity — Splitwise" };

export default function ActivityPage() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">Activity</h1>
      </header>
      <div className="card text-sm text-neutral-500">
        Nothing to show yet. Expense events will stream here.
      </div>
    </main>
  );
}
