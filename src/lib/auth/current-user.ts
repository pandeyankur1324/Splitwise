import { redirect } from "next/navigation";
import { getSessionUser } from "./session";
import type { User } from "@/db/schema";

/** Server-component / server-action helper. Returns null if not signed in. */
export async function currentUser(): Promise<User | null> {
  return getSessionUser();
}

/** Like currentUser(), but redirects to /login if not signed in. */
export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}
