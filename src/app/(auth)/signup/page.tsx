import { generateMetadata } from "@/shared/seo";
import { SignupForm } from "@/modules/auth/presentation/signup-form";

export const metadata = generateMetadata({
  title: "Create workspace · Nexara WACRM",
  description: "Bootstrap the first Nexara WACRM workspace.",
  path: "signup",
});

export default function SignupPage() {
  return <SignupForm />;
}
