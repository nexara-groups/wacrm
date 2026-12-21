import { generateMetadata } from "@/shared/seo";
import { BroadcastsScreen } from "@/modules/broadcasts/presentation/broadcasts-screen";

export const metadata = generateMetadata({
  title: "Broadcasts · Nexara WACRM",
  description: "WhatsApp broadcasts.",
  path: "broadcasts",
});

export default function BroadcastsPage() {
  return <BroadcastsScreen />;
}
