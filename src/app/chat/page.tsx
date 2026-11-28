import { ChatView } from "@/components/chat/chat-view";

export default function GlobalChatPage() {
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
