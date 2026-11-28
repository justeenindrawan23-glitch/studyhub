"use client";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { TERMS, type TermId } from "@/lib/constants";
import { rememberTerm, useLastTerm } from "@/hooks/use-term";

export function TermSwitcher() {
  const term = useLastTerm();
  const path = usePathname();
  const router = useRouter();

  function change(id: TermId) {
    rememberTerm(id);
    // Inside a term, keep the same subject/section and swap only the term.
    const m = path.match(/^\/t\/[^/]+(\/.*)?$/);
    router.push(m ? `/t/${id}${m[1] ?? ""}` : `/t/${id}`);
  }

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Term</span>
      <select
        value={term}
        onChange={(e) => change(e.target.value as TermId)}
        className="h-9 appearance-none rounded-lg border border-border bg-card pl-3 pr-8 text-sm font-medium"
      >
        {TERMS.map((t) => (
          <option key={t.id} value={t.id}>{t.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 h-4 w-4 text-muted-foreground" />
    </label>
  );
}
