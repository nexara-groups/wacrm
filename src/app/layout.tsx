import type { ReactNode } from "react";
import { IBM_Plex_Sans, IBM_Plex_Mono, Inter_Tight } from "next/font/google";
import { generateMetadata } from "@/shared/seo";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-inter-tight",
});

export const metadata = {
  ...generateMetadata({
    title: "Nexara WACRM",
    description: "Nexara WhatsApp CRM for teams — inbox, contacts, pipelines, and Meta Business onboarding.",
    path: "",
  }),
  icons: { icon: "/brand/favicon.svg" },
};

const themeScript = `(function(){try{var m=localStorage.getItem("nx-material")||"glass";var t=localStorage.getItem("nx-tone")||"light";var r=document.documentElement;r.setAttribute("data-material",m);r.setAttribute("data-tone",t);document.body&&document.body.setAttribute("data-material",m);document.body&&document.body.setAttribute("data-tone",t);}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable} ${interTight.variable}`} suppressHydrationWarning>
      <body className="min-h-screen" data-material="glass" data-tone="light" suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
      </body>
    </html>
  );
}
