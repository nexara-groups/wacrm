import { generateMetadata } from "@/shared/seo";
import { ContactsScreen } from "@/modules/contacts/presentation/contacts-screen";

export const metadata = generateMetadata({
  title: "Contacts · Nexara WACRM",
  description: "WhatsApp contacts.",
  path: "contacts",
});

export default function ContactsPage() {
  return <ContactsScreen />;
}
