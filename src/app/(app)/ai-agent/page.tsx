import { generateMetadata } from "@/shared/seo";
import { AiAgentScreen } from "@/modules/ai-agent/presentation/ai-agent-screen";

export const metadata = generateMetadata({
  title: "AI Agent · Nexara WACRM",
  description: "AI configuration and knowledge base.",
  path: "ai-agent",
});

export default function AiAgentPage() {
  return <AiAgentScreen />;
}
