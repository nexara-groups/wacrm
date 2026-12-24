import { generateMetadata } from "@/shared/seo";
import { JoinForm } from "@/modules/auth/presentation/join-form";
import { AuthStudio } from "@/modules/auth/presentation/auth-studio";

export const metadata = generateMetadata({
  title: "Accept invitation · Nexara WACRM",
  description: "Join a Nexara WACRM workspace from an invitation link.",
  path: "join",
});

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <AuthStudio>
      <JoinForm token={token} />
    </AuthStudio>
  );
}
