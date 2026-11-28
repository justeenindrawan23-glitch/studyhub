import Link from "next/link";
import type { Subject, TermId } from "@/lib/constants";

export function SubjectCard({ subject, term }: { subject: Subject; term: TermId }) {
  const Icon = subject.icon;
  return (
    <Link
      href={`/t/${term}/${subject.id}`}
      className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-md"
      style={{ borderTopColor: subject.color, borderTopWidth: 4 }}
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${subject.color}1f`, color: subject.color }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="text-sm font-semibold leading-tight">{subject.name}</span>
    </Link>
  );
}
