import { generateMetadata } from "@/shared/seo";
import { DevelopersScreen } from "@/modules/public-api/presentation/developers-screen";

export const metadata = generateMetadata({
  title: "Developers · Nexara WACRM",
  description: "API keys and outbound webhooks.",
  path: "settings/developers",
});

export default function DevelopersPage() {
  return <DevelopersScreen />;
}
