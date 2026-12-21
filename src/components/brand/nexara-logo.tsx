import { cn } from "@/lib/utils";

export function NexaraLogo({
  variant = "default",
  className,
  title = "Nexara",
}: {
  variant?: "default" | "reversed";
  className?: string;
  title?: string;
}) {
  const src = variant === "reversed" ? "/brand/nexara-mark-reversed.svg" : "/brand/nexara-mark.svg";
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={title} className={cn("block size-8", className)} />;
}
