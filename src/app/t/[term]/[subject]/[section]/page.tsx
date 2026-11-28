import { notFound } from "next/navigation";
import { SECTIONS, SUBJECTS, TERMS } from "@/lib/constants";
import { ComingSoon } from "@/components/coming-soon";

export function generateStaticParams() {
  const ids = [...SECTIONS.map((s) => s.id), "tools"];
  return TERMS.flatMap((t) => SUBJECTS.flatMap((s) => ids.map((section) => ({ term: t.id, subject: s.id, section }))));
}

export default async function SectionPage({ params }: { params: Promise<{ subject: string; section: string }> }) {
  const { subject, section } = await params;
  if (section === "tools") {
    if (subject !== "research") notFound();
    return <ComingSoon title="Research tools" step={5} />;
  }
  const s = SECTIONS.find((x) => x.id === section);
  if (!s) notFound();
  return <ComingSoon title={s.label} step={s.step} />;
}
