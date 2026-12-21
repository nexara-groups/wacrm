import Link from "next/link";
import { generateMetadata } from "@/shared/seo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = generateMetadata({
  title: "Dashboard · Nexara WACRM",
  description: "Nexara WACRM workspace overview.",
  path: "dashboard",
});

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#2C3F5E]">Dashboard</h1>
        <p className="text-muted-foreground">
          Milestone 1 is live: foundation, auth, and WhatsApp Business onboarding.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>WhatsApp Setup</CardTitle>
            <CardDescription>Connect Meta Embedded Signup or a manual Cloud API token.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link className="text-[#2C3F5E] underline" href="/settings/whatsapp">
              Open WhatsApp Setup & Business Profile
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Coming next</CardTitle>
            <CardDescription>Inbox, contacts, pipelines, broadcasts, and automations land in later milestones.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            The D1 schema for those modules is already applied.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
