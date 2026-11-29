"use client";
import { useParams } from "next/navigation";
import { ChatView } from "@/components/chat/chat-view";
import { AiOff } from "@/components/ai-off";
import { AI_FEATURES, getSubject, type SubjectId, type TermId } from "@/lib/constants";

export default function SubjectChatPage() {
  const { term, subject } = useParams<{ term: TermId; subject: SubjectId }>();
  if (!AI_FEATURES) return <AiOff />;
  return <ChatView term={term} subject={subject} color={getSubject(subject)?.color} />;
}
