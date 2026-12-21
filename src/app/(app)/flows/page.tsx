import { generateMetadata } from "@/shared/seo";
import { ComingSoon } from "@/modules/shell/presentation/coming-soon";

export const metadata = generateMetadata({
  title: "Flows · Nexara WACRM",
  description: "WhatsApp flows.",
  path: "flows",
});

export default function FlowsPage() {
  return <ComingSoon title="Flows" />;
}
