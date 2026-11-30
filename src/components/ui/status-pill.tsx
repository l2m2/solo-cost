import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Rounded status label with a leading dot. Colour comes from the caller
// (statusBadgeClass / TASK_STATUS_BADGE_CLASS) so the dot always matches the text.
export function StatusPill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium",
        className,
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}
