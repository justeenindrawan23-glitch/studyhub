import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { SUBJECTS, TERMS, getSubject, getTerm } from "@/lib/constants";
import { SectionTabs } from "@/components/subject/section-tabs";

export function generateStaticParams() {
  return TERMS.flatMap((t) => SUBJECTS.map((s) => ({ term: t.id, subject: s.id })));
}

export default async function SubjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ term: string; subject: string }>;
}) {
  const { term, subject } = await params;
  const s = getSubject(subject);
  if (!s) notFound();
  const Icon = s.icon;
  const base = `/t/${term}/${subject}`;
  return (
    <div className="space-y-4">
      <Link href={`/t/${term}`} className="inline-flex items-center text-sm text-muted-foreground">
        <ChevronLeft className="h-4 w-4" /> {getTerm(term)?.label}
      </Link>
      <div className="flex items-center gap-3">
        <span
          className="flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ backgroundColor: s.color, color: "white" }}
        >
          <Icon className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold">{s.name}</h1>
      </div>
      <SectionTabs
        base={base}
        color={s.color}
        extra={s.id === "research" ? [{ id: "tools", label: "Research tools" }] : undefined}
      />
      {children}
    </div>
  );
}
