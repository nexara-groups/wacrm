import { generateMetadata } from "@/shared/seo";
import { ComingSoon } from "@/modules/shell/presentation/coming-soon";

export const metadata = generateMetadata({
  title: "Contacts · Nexara WACRM",
  description: "WhatsApp contacts.",
  path: "contacts",
});

export default function ContactsPage() {
  return <ComingSoon title="Contacts" />;
}
