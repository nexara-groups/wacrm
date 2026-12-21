import { generateMetadata } from "@/shared/seo";
import { TemplatesScreen } from "@/modules/templates/presentation/templates-screen";

export const metadata = generateMetadata({
  title: "Templates · Nexara WACRM",
  description: "WhatsApp message templates.",
  path: "templates",
});

export default function TemplatesPage() {
  return <TemplatesScreen />;
}
