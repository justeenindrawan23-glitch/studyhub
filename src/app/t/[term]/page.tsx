import { SUBJECTS, getTerm, type TermId } from "@/lib/constants";
import { SubjectCard } from "@/components/subject/subject-card";

export default async function TermPage({ params }: { params: Promise<{ term: string }> }) {
  const { term } = await params;
  const t = getTerm(term)!;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t.label}</h1>
        <p className="text-sm text-muted-foreground">Choose a subject.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SUBJECTS.map((s) => (
          <SubjectCard key={s.id} subject={s} term={term as TermId} />
        ))}
      </div>
    </div>
  );
}
