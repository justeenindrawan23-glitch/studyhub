"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, GraduationCap, Home, Layers, MessageCircle, Search, Settings } from "lucide-react";
import { TermSwitcher } from "./term-switcher";
import { ThemeToggle } from "./theme-toggle";
import { useLastTerm } from "@/hooks/use-term";
import { cn } from "@/lib/utils";
import { AI_FEATURES } from "@/lib/constants";

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const term = useLastTerm();
  const nav = [
    { href: "/", label: "Home", icon: Home, active: path === "/" },
    { href: `/t/${term}`, label: "Subjects", icon: GraduationCap, active: path.startsWith("/t/") },
    { href: "/review", label: "Review", icon: Layers, active: path.startsWith("/review") },
    { href: "/calendar", label: "Calendar", icon: CalendarDays, active: path.startsWith("/calendar") },
    ...(AI_FEATURES ? [{ href: "/chat", label: "Chat", icon: MessageCircle, active: path === "/chat" }] : []),
  ];

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-border bg-background/90 px-4 py-2 backdrop-blur">
        <Link href="/" className="mr-auto text-lg font-bold whitespace-nowrap tracking-tight">
          Study<span className="text-primary">Hub</span>
        </Link>
        <TermSwitcher />
        <Link href="/search" aria-label="Search" className="rounded-lg p-2 hover:bg-muted">
          <Search className="h-5 w-5" />
        </Link>
        <ThemeToggle />
        <Link href="/settings" aria-label="Settings" className="rounded-lg p-2 hover:bg-muted">
          <Settings className="h-5 w-5" />
        </Link>
      </header>

      <main className="flex-1 px-4 pb-24 pt-4">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <ul className={`mx-auto grid max-w-3xl ${AI_FEATURES ? "grid-cols-5" : "grid-cols-4"}`}>
          {nav.map(({ href, label, icon: Icon, active }) => (
            <li key={label}>
              <Link
                href={href}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[11px]",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
