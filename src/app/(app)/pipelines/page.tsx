import { generateMetadata } from "@/shared/seo";
import { ComingSoon } from "@/modules/shell/presentation/coming-soon";

export const metadata = generateMetadata({
  title: "Pipelines · Nexara WACRM",
  description: "Sales pipelines.",
  path: "pipelines",
});

export default function PipelinesPage() {
  return <ComingSoon title="Pipelines" />;
}
