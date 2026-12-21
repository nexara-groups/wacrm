import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,_#66a0cc33,_transparent_45%),linear-gradient(180deg,#f4f7fb,#e7eef6)] px-4">
      {children}
    </div>
  );
}
