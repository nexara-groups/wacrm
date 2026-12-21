import type { ReactNode } from "react";
import { AppShell } from "@/modules/shell/presentation/app-shell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
