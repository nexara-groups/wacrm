import { generateMetadata } from "@/shared/seo";
import { AdminScreen } from "@/modules/billing/presentation/admin-screen";
import { AppShell } from "@/modules/shell/presentation/app-shell";

export const metadata = generateMetadata({
  title: "Admin · Nexara WACRM",
  description: "Platform administration.",
  path: "admin",
});

export default function AdminPage() {
  return (
    <AppShell>
      <AdminScreen />
    </AppShell>
  );
}
