import { connection } from "next/server";
import { getAppData } from "./_lib/server-store";
import { AppShell } from "./_components/AppShell";

// The store app is always request-time data; block the shell rather than
// painting a skeleton over the operator's stock view.
export const instant = false;

export default async function Page() {
  // The sheet is the source of truth; never bake it into a static page.
  await connection();
  const initialData = await getAppData();
  return <AppShell initialData={initialData} />;
}
