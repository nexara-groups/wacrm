import { generateMetadata } from "@/shared/seo";
import { ComingSoon } from "@/modules/shell/presentation/coming-soon";

export const metadata = generateMetadata({
  title: "Automations · Nexara WACRM",
  description: "WhatsApp automations.",
  path: "automations",
});

export default function AutomationsPage() {
  return <ComingSoon title="Automations" />;
}
