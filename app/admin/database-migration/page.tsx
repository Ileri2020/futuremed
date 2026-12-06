import { redirect } from "next/navigation";
import { usersession } from "@/session";
import DatabaseMigrationWorkspace from "@/components/myComponents/subs/DatabaseMigrationWorkspace";

export default async function DatabaseMigrationPage() {
  const session = await usersession();
  if (session?.user?.role !== "admin") {
    redirect("/");
  }

  return <DatabaseMigrationWorkspace />;
}
