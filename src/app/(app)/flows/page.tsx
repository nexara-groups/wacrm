import { generateMetadata } from "@/shared/seo";
import { AutomationsScreen } from "@/modules/automations/presentation/automations-screen";

export const metadata = generateMetadata({
  title: "Flows · Nexara WACRM",
  description: "WhatsApp flows.",
  path: "flows",
});

export default function FlowsPage() {
  return <AutomationsScreen />;
}
