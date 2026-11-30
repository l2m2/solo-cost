import type { ReactNode } from "react";

// Page title row: title (+ optional inline badge) and description on the
// left, page-level actions on the right. Wraps on narrow windows.
export function PageHeader({ title, badge, description, actions }: {
  title: ReactNode;
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
          {badge}
        </div>
        {description && <div className="text-[13px] text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
