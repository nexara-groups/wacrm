import { Suspense } from "react";
import { generateMetadata } from "@/shared/seo";
import { LoginForm } from "@/modules/auth/presentation/login-form";

export const metadata = generateMetadata({
  title: "Sign in · Nexara WACRM",
  description: "Sign in to your Nexara WACRM workspace.",
  path: "login",
});

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
