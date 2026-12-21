import { generateMetadata } from "@/shared/seo";
import { DealsScreen } from "@/modules/deals/presentation/deals-screen";

export const metadata = generateMetadata({
  title: "Deals · Nexara WACRM",
  description: "Sales pipeline.",
  path: "deals",
});

export default function DealsPage() {
  return <DealsScreen />;
}
