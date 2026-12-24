import { generateMetadata } from "@/shared/seo";
import { BillingScreen } from "@/modules/billing/presentation/billing-screen";

export const metadata = generateMetadata({
  title: "Billing · Nexara WACRM",
  description: "Prepaid credit wallet.",
  path: "settings/billing",
});

export default function BillingPage() {
  return <BillingScreen />;
}
