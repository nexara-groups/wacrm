import { generateMetadata } from "@/shared/seo";
import { ComingSoon } from "@/modules/shell/presentation/coming-soon";

export const metadata = generateMetadata({
  title: "Inbox · Nexara WACRM",
  description: "Shared WhatsApp inbox.",
  path: "inbox",
});

export default function InboxPage() {
  return <ComingSoon title="Inbox" />;
}
