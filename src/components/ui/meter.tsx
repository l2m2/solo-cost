import { cn } from "@/lib/utils";

// Thin horizontal progress bar. The fill colour defaults to the accent;
// pass e.g. "bg-strong" for a neutral magnitude bar.
export function Meter({ value, max, className, fillClassName = "bg-primary" }: {
  value: number;
  max: number;
  className?: string;
  fillClassName?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)}>
      <div className={cn("h-full rounded-full", fillClassName)} style={{ width: `${pct}%` }} />
    </div>
  );
}
