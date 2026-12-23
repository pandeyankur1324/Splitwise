import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/current-user";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  if (user) redirect("/home");

  return (
    <div className="flex flex-1 flex-col px-6 py-10">
      <Link href="/" className="mb-8 flex items-center gap-2 self-start">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-bold text-white">
          ₹
        </span>
        <span className="font-semibold">Splitwise</span>
      </Link>
      {children}
    </div>
  );
}
