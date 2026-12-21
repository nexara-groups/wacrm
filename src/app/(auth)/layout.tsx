import type { ReactNode } from "react";
import { AuthStudio } from "@/modules/auth/presentation/auth-studio";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthStudio>{children}</AuthStudio>;
}
