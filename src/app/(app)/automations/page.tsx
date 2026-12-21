import { generateMetadata } from "@/shared/seo";
import { AutomationsScreen } from "@/modules/automations/presentation/automations-screen";

export const metadata = generateMetadata({
  title: "Automations · Nexara WACRM",
  description: "WhatsApp automations.",
  path: "automations",
});

export default function AutomationsPage() {
  return <AutomationsScreen />;
}
