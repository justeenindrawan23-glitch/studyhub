import {
  Calculator, BookOpen, FlaskConical, Briefcase, Monitor, Languages,
  Landmark, Sparkles, Dumbbell, Microscope, type LucideIcon,
} from "lucide-react";

export type TermId = "g10s1" | "g10s2" | "g11s1" | "g11s2" | "g12s1" | "g12s2";
export type SubjectId =
  | "math" | "english" | "chemistry" | "business" | "it"
  | "bindo" | "ppkn" | "agama" | "pe" | "research";

export interface Term { id: TermId; grade: 10 | 11 | 12; semester: 1 | 2; label: string; short: string }
export interface Subject { id: SubjectId; name: string; color: string; icon: LucideIcon }

export const TERMS: Term[] = [
  { id: "g10s1", grade: 10, semester: 1, label: "Grade 10 Sem 1", short: "10·1" },
  { id: "g10s2", grade: 10, semester: 2, label: "Grade 10 Sem 2", short: "10·2" },
  { id: "g11s1", grade: 11, semester: 1, label: "Grade 11 Sem 1", short: "11·1" },
  { id: "g11s2", grade: 11, semester: 2, label: "Grade 11 Sem 2", short: "11·2" },
  { id: "g12s1", grade: 12, semester: 1, label: "Grade 12 Sem 1", short: "12·1" },
  { id: "g12s2", grade: 12, semester: 2, label: "Grade 12 Sem 2", short: "12·2" },
];

export const SUBJECTS: Subject[] = [
  { id: "math", name: "Math", color: "#4f46e5", icon: Calculator },
  { id: "english", name: "English", color: "#0ea5e9", icon: BookOpen },
  { id: "chemistry", name: "Chemistry", color: "#10b981", icon: FlaskConical },
  { id: "business", name: "Business", color: "#f59e0b", icon: Briefcase },
  { id: "it", name: "IT", color: "#6366f1", icon: Monitor },
  { id: "bindo", name: "Bahasa Indonesia", color: "#ef4444", icon: Languages },
  { id: "ppkn", name: "PPKn", color: "#b91c1c", icon: Landmark },
  { id: "agama", name: "Agama", color: "#14b8a6", icon: Sparkles },
  { id: "pe", name: "PE", color: "#f97316", icon: Dumbbell },
  { id: "research", name: "Project Research", color: "#a855f7", icon: Microscope },
];

/**
 * One switch for every AI feature (chat, summaries, token budget, AI search model).
 * Off for now. To turn AI back on, set NEXT_PUBLIC_AI_FEATURES=on in Vercel
 * (Settings > Environment Variables) and redeploy.
 */
export const AI_FEATURES = process.env.NEXT_PUBLIC_AI_FEATURES === "on";

export const ALL_SECTIONS = [
  { id: "resources", label: "Resources", step: 2 },
  { id: "notes", label: "Notes", step: 4 },
  { id: "flashcards", label: "Flashcards", step: 4 },
  { id: "quizzes", label: "Quizzes", step: 4 },
  { id: "tasks", label: "Tasks", step: 5 },
  { id: "chat", label: "Chat", step: 3 },
] as const;
export type SectionId = (typeof ALL_SECTIONS)[number]["id"];
export const SECTIONS = ALL_SECTIONS.filter((s) => AI_FEATURES || s.id !== "chat");

export const DEFAULT_TERM: TermId = "g10s1";

export const getTerm = (id: string) => TERMS.find((t) => t.id === id);
export const getSubject = (id: string) => SUBJECTS.find((s) => s.id === id);
