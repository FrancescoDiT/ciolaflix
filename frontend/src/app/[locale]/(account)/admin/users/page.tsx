import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Forbidden } from "@/features/admin/admin-only";
import { UsersView } from "@/features/admin/users-view";
import { getSessionRole } from "@/lib/api/server-session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("admin"))("title") };
}

/** Chi ha una sessione senza il ruolo giusto viene fermato qui. Gli altri casi li risolve AdminOnly nel browser. */
export default async function UsersPage() {
  if ((await getSessionRole()) === "user") return <Forbidden />;
  return <UsersView />;
}
