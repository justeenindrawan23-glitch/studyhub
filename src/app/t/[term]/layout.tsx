import { notFound } from "next/navigation";
import { TERMS, getTerm, type TermId } from "@/lib/constants";
import { RememberTerm } from "@/components/layout/remember-term";

export function generateStaticParams() {
  return TERMS.map((t) => ({ term: t.id }));
}

export default async function TermLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ term: string }>;
}) {
  const { term } = await params;
  if (!getTerm(term)) notFound();
  return (
    <>
      <RememberTerm term={term as TermId} />
      {children}
    </>
  );
}
