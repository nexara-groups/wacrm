import { generateMetadata } from "@/shared/seo";
import { WhatsAppSetupScreen } from "@/modules/whatsapp-onboarding/presentation/whatsapp-setup-screen";

export const metadata = generateMetadata({
  title: "WhatsApp Setup · Nexara WACRM",
  description: "Connect WhatsApp Business and edit the Business Profile.",
  path: "settings/whatsapp",
});

export default function WhatsAppSettingsPage() {
  return <WhatsAppSetupScreen />;
}
