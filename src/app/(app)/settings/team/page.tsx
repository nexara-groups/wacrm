import { generateMetadata } from "@/shared/seo";
import { TeamScreen } from "@/modules/team/presentation/team-screen";

export const metadata = generateMetadata({
  title: "Team · Nexara WACRM",
  description: "Workspace members, roles, and invitations.",
  path: "settings/team",
});

export default function TeamPage() {
  return <TeamScreen />;
}
