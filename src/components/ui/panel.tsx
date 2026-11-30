import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Bordered surface with an optional ruled header row (title left, extras
// right). The shared section container across dashboard and detail pages.
export function Panel({ title, right, className, bodyClassName, children }: {
  title?: ReactNode;
  right?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card text-card-foreground", className)}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 border-b px-[18px] py-3.5">
          {title ? <h2 className="text-sm font-semibold">{title}</h2> : <span />}
          {right}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
