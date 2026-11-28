import { Card } from "@/components/ui/card";

export function ComingSoon({ title, step }: { title: string; step: number }) {
  return (
    <Card className="text-center">
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">This part is built in step {step}.</p>
    </Card>
  );
}
