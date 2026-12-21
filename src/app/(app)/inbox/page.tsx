import { generateMetadata } from "@/shared/seo";
import { InboxScreen } from "@/modules/inbox/presentation/inbox-screen";

export const metadata = generateMetadata({
  title: "Inbox · Nexara WACRM",
  description: "Shared WhatsApp inbox.",
  path: "inbox",
});

export default function InboxPage() {
  return <InboxScreen />;
}
