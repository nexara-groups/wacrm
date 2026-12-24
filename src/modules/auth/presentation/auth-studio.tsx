import type { ReactNode } from "react";
import { NexaraLogo } from "@/components/brand/nexara-logo";

const PREVIEWS = [
  { title: "Shared Live Inbox", body: "Assign, reply, and keep the 24-hour window visible." },
  { title: "Meta Embedded Signup", body: "Connect a WhatsApp Business number without leaving the app." },
  { title: "AI & Broadcasts", body: "Draft replies and send approved templates to the right audience." },
];

export function AuthStudio({ children }: { children: ReactNode }) {
  return (
    <div className="nx-auth grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <section className="order-2 flex flex-col justify-center gap-8 px-6 py-10 lg:order-1 lg:px-16">
        <div className="flex items-center gap-3">
          <NexaraLogo variant="reversed" className="size-12" />
          <p className="text-xs tracking-[0.38em] text-[#66A0CC]">N E X A R A · W A C R M</p>
        </div>
        <div className="max-w-xl">
          <h1 className="text-4xl font-semibold tracking-[-0.02em] text-white md:text-5xl">
            WhatsApp operations, built for Nexara teams.
          </h1>
          <p className="mt-4 text-base text-white/70">
            Inbox, onboarding, broadcasts, and billing in one workspace — with the same materials as Agency OS.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {PREVIEWS.map((item) => (
            <article key={item.title} className="nx-auth-card p-4">
              <p className="text-sm font-medium text-white">{item.title}</p>
              <p className="mt-2 text-sm text-white/65">{item.body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="order-1 flex items-center justify-center px-4 py-10 lg:order-2">
        <div className="nx-auth-card w-full max-w-md p-6 text-white">{children}</div>
      </section>
    </div>
  );
}
