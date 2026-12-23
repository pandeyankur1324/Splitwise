export default async function GroupExpensesPage() {
  return (
    <main className="flex flex-col gap-4 p-6">
      <div className="card text-sm text-neutral-500">
        <p className="font-medium text-neutral-800 dark:text-neutral-200">
          No expenses yet
        </p>
        <p className="mt-1">
          Tap the + button to add one. We&apos;ll wire this up in phase 4.
        </p>
      </div>
    </main>
  );
}
