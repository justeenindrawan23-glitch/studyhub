import Link from "next/link";

export function AiOff() {
  return (
    <div className="rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">
      <p className="font-semibold text-foreground">AI is turned off for now</p>
      <p className="mt-1">Everything else works without it.</p>
      <Link href="/" className="mt-3 inline-block text-primary underline">Go home</Link>
    </div>
  );
}
