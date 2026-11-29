import { ChatView } from "@/components/chat/chat-view";
import { AiOff } from "@/components/ai-off";
import { AI_FEATURES } from "@/lib/constants";

export default function GlobalChatPage() {
  if (!AI_FEATURES) return <AiOff />;
  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-2xl font-bold">Ask anything</h1>
        <p className="text-sm text-muted-foreground">Searches your resources from every subject and term.</p>
      </div>
      <ChatView />
    </div>
  );
}
