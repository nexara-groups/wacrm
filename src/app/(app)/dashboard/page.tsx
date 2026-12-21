import { generateMetadata } from "@/shared/seo";
import { DashboardScreen } from "@/modules/dashboard/presentation/dashboard-screen";

export const metadata = generateMetadata({
  title: "Dashboard · Nexara WACRM",
  description: "Nexara WACRM workspace overview.",
  path: "dashboard",
});

export default function DashboardPage() {
  return <DashboardScreen />;
}
