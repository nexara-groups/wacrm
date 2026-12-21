import { generateMetadata } from "@/shared/seo";
import { DealsScreen } from "@/modules/deals/presentation/deals-screen";

export const metadata = generateMetadata({
  title: "Pipelines · Nexara WACRM",
  description: "Sales pipelines.",
  path: "pipelines",
});

export default function PipelinesPage() {
  return <DealsScreen />;
}
