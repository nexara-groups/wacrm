import { generateMetadata } from "@/shared/seo";
import { ComingSoon } from "@/modules/shell/presentation/coming-soon";

export const metadata = generateMetadata({
  title: "Broadcasts · Nexara WACRM",
  description: "WhatsApp broadcasts.",
  path: "broadcasts",
});

export default function BroadcastsPage() {
  return <ComingSoon title="Broadcasts" />;
}
