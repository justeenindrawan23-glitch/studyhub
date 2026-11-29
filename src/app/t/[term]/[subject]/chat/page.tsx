"use client";
import { useParams } from "next/navigation";
import { ChatView } from "@/components/chat/chat-view";
import { getSubject, type SubjectId, type TermId } from "@/lib/constants";

export default function SubjectChatPage() {
  const { term, subject } = useParams<{ term: TermId; subject: SubjectId }>();
  return <ChatView term={term} subject={subject} color={getSubject(subject)?.color} />;
}
