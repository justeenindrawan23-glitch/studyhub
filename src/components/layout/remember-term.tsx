"use client";
import { useEffect } from "react";
import { rememberTerm } from "@/hooks/use-term";
import type { TermId } from "@/lib/constants";

export function RememberTerm({ term }: { term: TermId }) {
  useEffect(() => rememberTerm(term), [term]);
  return null;
}
