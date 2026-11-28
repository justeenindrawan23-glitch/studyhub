import { redirect } from "next/navigation";

export default async function SubjectPage({ params }: { params: Promise<{ term: string; subject: string }> }) {
  const { term, subject } = await params;
  redirect(`/t/${term}/${subject}/resources`);
}
