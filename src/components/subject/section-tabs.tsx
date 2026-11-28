"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SECTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function SectionTabs({ base, color, extra }: { base: string; color: string; extra?: { id: string; label: string }[] }) {
  const path = usePathname();
  const tabs = [...SECTIONS, ...(extra ?? [])];
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <div className="flex w-max gap-1 rounded-xl bg-muted p-1">
        {tabs.map((s) => {
          const href = `${base}/${s.id}`;
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link
              key={s.id}
              href={href}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap",
                active ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
              style={active ? { color } : undefined}
            >
              {s.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
