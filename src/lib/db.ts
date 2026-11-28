import Dexie, { type EntityTable } from "dexie";
import type { SubjectId, TermId } from "./constants";

/** Every stored row has these. Times are epoch ms. */
interface Base { id: string; createdAt: number; updatedAt: number }

export type ResourceType = "pdf" | "image" | "docx" | "pptx" | "link" | "youtube" | "text";
export type ResourceStatus = "pending" | "extracted" | "embedded" | "failed";
export type ChatMode = "explain" | "steps" | "example" | "quiz" | "summarize" | "check";

export interface Resource extends Base {
  termId: TermId; subjectId: SubjectId; type: ResourceType; title: string;
  chapter?: string; tags: string[]; fileId?: string; url?: string;
  extractedText?: string; status: ResourceStatus;
  /** SHA-256 of the file bytes or text, so the same file is never processed twice. */
  contentHash?: string; summary?: string; summaryAt?: number;
}
export interface StoredFile { id: string; blob: Blob; mime: string; size: number; name: string }
export interface Chunk {
  id: string; resourceId: string; termId: TermId; subjectId: SubjectId;
  idx: number; text: string; tokenCount: number; embedding?: Float32Array; page?: number;
}
export interface Chat extends Base {
  termId?: TermId; subjectId?: SubjectId; title: string;
  rollingSummary: string; summarizedUpTo: number;
}
export interface Message {
  id: string; chatId: string; createdAt: number; role: "user" | "assistant"; content: string;
  mode?: ChatMode; deep?: boolean; sourceChunkIds?: string[]; fromGeneralKnowledge?: boolean;
  inputTokens?: number; outputTokens?: number; cachedTokens?: number; expandedFromId?: string; fromCache?: boolean;
}
export interface AnswerCacheEntry {
  id: string; scope: string; mode: ChatMode; question: string;
  questionEmbedding: Float32Array; answer: string; hits: number; createdAt: number;
}
export interface Note extends Base { termId: TermId; subjectId: SubjectId; title: string; markdown: string; tags: string[] }
export interface Flashcard extends Base {
  termId: TermId; subjectId: SubjectId; resourceId?: string; chapter?: string;
  front: string; back: string;
  /** SM-2 */ ease: number; interval: number; reps: number; due: number; lapses: number;
}
export interface Review { id: string; cardId: string; grade: number; reviewedAt: number }
export interface QuizQuestion { type: "mcq" | "short"; prompt: string; options?: string[]; answer: string; explanation?: string; topic?: string }
export interface Quiz extends Base { termId: TermId; subjectId: SubjectId; chapter?: string; sourceResourceIds: string[]; title: string; questions: QuizQuestion[] }
export interface QuizAttempt { id: string; quizId: string; termId: TermId; subjectId: SubjectId; answers: string[]; score: number; total: number; weakTopics: string[]; takenAt: number }
export interface GradeComponent extends Base { termId: TermId; subjectId: SubjectId; name: string; weight: number }
export interface Assessment extends Base { componentId: string; termId: TermId; subjectId: SubjectId; name: string; score: number; maxScore: number; date: number }
export interface GradeTarget { id: string; termId: TermId; subjectId: SubjectId; target: number }
export interface Task extends Base { termId: TermId; subjectId: SubjectId; type: "homework" | "test" | "project"; title: string; dueAt: number; remindAt: number[]; done: boolean }
export interface StudySession { id: string; termId: TermId; subjectId: SubjectId; startedAt: number; minutes: number; kind: "pomodoro" | "manual" }
export interface UsageEntry { id: string; date: string; at: number; model: string; inputTokens: number; outputTokens: number; cachedTokens: number; feature: "chat" | "summary" | "flashcards" | "quiz" | "rolling-summary" }
export interface Setting { key: string; value: unknown }
export interface Source extends Base { termId: TermId; type: "book" | "web" | "journal" | "other"; author: string; title: string; year?: string; url?: string; publisher?: string; notes?: string }
export interface OutlineItem extends Base { termId: TermId; parentId?: string; order: number; heading: string; body: string }
export interface ChecklistItem extends Base { termId: TermId; label: string; done: boolean; dueAt?: number }

export class StudyHubDB extends Dexie {
  resources!: EntityTable<Resource, "id">;
  files!: EntityTable<StoredFile, "id">;
  chunks!: EntityTable<Chunk, "id">;
  chats!: EntityTable<Chat, "id">;
  messages!: EntityTable<Message, "id">;
  answerCache!: EntityTable<AnswerCacheEntry, "id">;
  notes!: EntityTable<Note, "id">;
  flashcards!: EntityTable<Flashcard, "id">;
  reviews!: EntityTable<Review, "id">;
  quizzes!: EntityTable<Quiz, "id">;
  quizAttempts!: EntityTable<QuizAttempt, "id">;
  gradeComponents!: EntityTable<GradeComponent, "id">;
  assessments!: EntityTable<Assessment, "id">;
  gradeTargets!: EntityTable<GradeTarget, "id">;
  tasks!: EntityTable<Task, "id">;
  studySessions!: EntityTable<StudySession, "id">;
  usage!: EntityTable<UsageEntry, "id">;
  settings!: EntityTable<Setting, "key">;
  sources!: EntityTable<Source, "id">;
  outlineItems!: EntityTable<OutlineItem, "id">;
  checklist!: EntityTable<ChecklistItem, "id">;

  constructor() {
    super("studyhub");
    // Only indexed fields are listed. "*tags" is a multi-entry index.
    this.version(1).stores({
      resources: "id, [termId+subjectId], subjectId, type, chapter, *tags, contentHash, status, updatedAt",
      files: "id",
      chunks: "id, resourceId, [termId+subjectId]",
      chats: "id, [termId+subjectId], updatedAt",
      messages: "id, chatId, [chatId+createdAt]",
      answerCache: "id, scope",
      notes: "id, [termId+subjectId], *tags, updatedAt",
      flashcards: "id, [termId+subjectId], due, resourceId",
      reviews: "id, cardId, reviewedAt",
      quizzes: "id, [termId+subjectId], updatedAt",
      quizAttempts: "id, quizId, [termId+subjectId], takenAt",
      gradeComponents: "id, [termId+subjectId]",
      assessments: "id, componentId, [termId+subjectId]",
      gradeTargets: "id, [termId+subjectId]",
      tasks: "id, [termId+subjectId], dueAt, done",
      studySessions: "id, [termId+subjectId], subjectId, startedAt",
      usage: "id, date, at",
      settings: "key",
      sources: "id, termId",
      outlineItems: "id, termId, parentId",
      checklist: "id, termId",
    });
  }
}

export const db = new StudyHubDB();

export const newId = () => crypto.randomUUID();
export const now = () => Date.now();

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return (row?.value as T) ?? fallback;
}
export const setSetting = (key: string, value: unknown) => db.settings.put({ key, value });
