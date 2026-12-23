import { requireUser } from "@/lib/auth/current-user";
import { TabBar } from "@/components/tab-bar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireUser();

  return (
    <>
      <div className="flex-1 pb-20">{children}</div>
      <TabBar />
    </>
  );
}
