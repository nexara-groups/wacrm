import { generateMetadata } from "@/shared/seo";
import { BroadcastDetailScreen } from "@/modules/broadcasts/presentation/broadcast-detail-screen";

export const metadata = generateMetadata({
  title: "Broadcast · Nexara WACRM",
  description: "Campaign delivery status by recipient.",
  path: "broadcasts",
});

export default async function BroadcastDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BroadcastDetailScreen id={id} />;
}
