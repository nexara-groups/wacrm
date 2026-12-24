import type { ReactNode, SVGProps } from "react";
import { cn } from "@/lib/utils";

type IconProps = SVGProps<SVGSVGElement> & { className?: string };

function Svg({ className, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("nx-ico", className)}
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconDashboard(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-dash", props.className)}>
      <rect className="p1" x="3.5" y="3.5" width="7" height="7" rx="1.4" />
      <rect className="p2" x="13.5" y="3.5" width="7" height="7" rx="1.4" />
      <rect className="p3" x="3.5" y="13.5" width="7" height="7" rx="1.4" />
      <rect className="p4" x="13.5" y="13.5" width="7" height="7" rx="1.4" />
    </Svg>
  );
}

export function IconInbox(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-inbox", props.className)}>
      <path className="tray" d="M4 13.5 6.2 6.8A2 2 0 0 1 8.1 5.5h7.8a2 2 0 0 1 1.9 1.3L20 13.5v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path className="flap" d="M4 13.5h4.2l1.3 2h5l1.3-2H20" />
      <circle className="dot" cx="12" cy="9" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconContacts(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-contacts", props.className)}>
      <circle className="back" cx="15.2" cy="8.2" r="2.3" />
      <path className="back" d="M19.4 18.2c-.4-2.2-2-3.4-4.2-3.4" />
      <circle className="front" cx="9.2" cy="8.4" r="2.6" />
      <path className="front" d="M4.6 18.4c.5-2.6 2.3-4 4.6-4s4.1 1.4 4.6 4" />
    </Svg>
  );
}

export function IconDeals(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-deals", props.className)}>
      <path className="b1" d="M6 18V11" />
      <path className="b2" d="M12 18V7" />
      <path className="b3" d="M18 18V13" />
      <path d="M4 19.5h16" />
    </Svg>
  );
}

export function IconTemplates(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-templates", props.className)}>
      <path className="sheet" d="M7 3.8h7.2L19 8.6V20a1.2 1.2 0 0 1-1.2 1.2H7A1.2 1.2 0 0 1 5.8 20V5A1.2 1.2 0 0 1 7 3.8z" />
      <path className="fold" d="M14.2 3.8V8.6H19" />
      <path className="l1" d="M8.4 12h7.2" />
      <path className="l2" d="M8.4 15.2h7.2" />
      <path className="l3" d="M8.4 18.2h4.6" />
    </Svg>
  );
}

export function IconBroadcasts(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-broadcasts", props.className)}>
      <path className="horn" d="M4.5 10.2v3.6c0 .7.6 1.3 1.3 1.3H8l6.4 3.2V5.7L8 8.9H5.8c-.7 0-1.3.6-1.3 1.3z" />
      <path className="wave w1" d="M17.2 9.2a3.4 3.4 0 0 1 0 5.6" />
      <path className="wave w2" d="M19.2 7.4a6 6 0 0 1 0 9.2" />
    </Svg>
  );
}

export function IconAutomations(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-automations", props.className)}>
      <rect x="6" y="8" width="12" height="10" rx="2.2" />
      <path className="antenna" d="M12 8V5.2" />
      <circle className="node" cx="12" cy="4.4" r="1.1" fill="currentColor" stroke="none" />
      <circle className="eye" cx="9.4" cy="12.4" r="0.9" fill="currentColor" stroke="none" />
      <circle className="eye" cx="14.6" cy="12.4" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconAi(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-ai", props.className)}>
      <path className="star" d="M12 3.6 13.3 8l4.5.2-3.5 2.8 1.2 4.3L12 12.8 8.5 15.3l1.2-4.3L6.2 8.2 10.7 8z" />
      <path className="spark s1" d="M18.6 4.4v2.4M17.4 5.6h2.4" />
      <path className="spark s2" d="M5.2 16.4v2M4.2 17.4h2" />
    </Svg>
  );
}

export function IconWhatsApp(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-gear", props.className)}>
      <circle cx="12" cy="12" r="3" />
      <path className="gear" d="M12 3.6v2.1M12 18.3v2.1M4.9 7.2l1.8 1M17.3 15.8l1.8 1M4.9 16.8l1.8-1M17.3 8.2l1.8-1" />
    </Svg>
  );
}

export function IconBilling(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-billing", props.className)}>
      <rect className="card" x="3.4" y="6.2" width="17.2" height="11.6" rx="1.8" />
      <path className="stripe" d="M3.4 10h17.2" />
      <path className="sheen" d="M8 16.2h4.4" />
    </Svg>
  );
}

export function IconDevelopers(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-dev", props.className)}>
      <path className="left" d="M8.2 8 4.8 12l3.4 4" />
      <path className="slash" d="M13.4 7.2 10.6 16.8" />
      <path className="right" d="M15.8 8 19.2 12l-3.4 4" />
    </Svg>
  );
}

export function IconTeam(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-team", props.className)}>
      <circle className="front" cx="9" cy="9" r="2.4" />
      <path className="front" d="M4.8 17.2c.4-2.4 2.1-3.6 4.2-3.6s3.8 1.2 4.2 3.6" />
      <circle className="back" cx="16.2" cy="9.4" r="2" />
      <path className="back" d="M14.4 17.2c.3-1.7 1.4-2.7 3-2.7 1.2 0 2.2.6 2.7 1.7" />
    </Svg>
  );
}

export function IconAdmin(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-admin", props.className)}>
      <path className="shield" d="M12 3.6 19 6.4v5.3c0 4.1-2.8 6.9-7 8.3-4.2-1.4-7-4.2-7-8.3V6.4z" />
      <path className="gleam" d="M9.2 12.1 11.1 14l3.8-4" />
    </Svg>
  );
}

export function IconAppearance(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-appearance", props.className)}>
      <circle className="sun" cx="12" cy="12" r="3.2" />
      <path className="rays" d="M12 3.8v1.8M12 18.4v1.8M3.8 12h1.8M18.4 12h1.8M6.1 6.1l1.3 1.3M16.6 16.6l1.3 1.3M17.9 6.1l-1.3 1.3M7.4 16.6l-1.3 1.3" />
    </Svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-menu", props.className)}>
      <path className="a" d="M5 8h14" />
      <path className="b" d="M5 12h14" />
      <path className="c" d="M5 16h10" />
    </Svg>
  );
}

export function IconSignOut(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-signout", props.className)}>
      <path d="M10 5.5H6.8A1.8 1.8 0 0 0 5 7.3v9.4A1.8 1.8 0 0 0 6.8 18.5H10" />
      <path className="arrow" d="M10.5 12H19M16.2 8.8 19.4 12l-3.2 3.2" />
    </Svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-plus", props.className)}>
      <path className="plus" d="M12 6v12M6 12h12" />
    </Svg>
  );
}

export function IconSend(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-send", props.className)}>
      <path className="plane" d="M4.4 11.2 19.2 4.8 14.6 19.4l-2.7-6.2z" />
      <path className="plane" d="M11.9 13.2 19.2 4.8" />
    </Svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-trash", props.className)}>
      <path className="lid" d="M5 8h14M9.2 8V6.4A1.2 1.2 0 0 1 10.4 5.2h3.2A1.2 1.2 0 0 1 14.8 6.4V8" />
      <path d="M7.2 8.2 8 18.2A1.4 1.4 0 0 0 9.4 19.5h5.2A1.4 1.4 0 0 0 16 18.2l.8-10" />
    </Svg>
  );
}

export function IconChevron(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-chevron", props.className)}>
      <path className="chev" d="M9 6.5 15 12 9 17.5" />
    </Svg>
  );
}

export function IconMessages(props: IconProps) {
  return (
    <Svg {...props} className={cn("nx-ico-messages", props.className)}>
      <path className="bubble" d="M5 6.2h14A1.6 1.6 0 0 1 20.6 7.8v7.2A1.6 1.6 0 0 1 19 16.6H10l-4.2 3v-3H5A1.6 1.6 0 0 1 3.4 15V7.8A1.6 1.6 0 0 1 5 6.2z" />
    </Svg>
  );
}
