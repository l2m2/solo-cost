import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import { AlertCircle } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Meter } from "@/components/ui/meter";
import { formatCNY, formatCNYCompact } from "@/lib/money";
import type { DashboardSummary, DashYearRow } from "@/types";

function KpiCard({ label, value, valueClassName, footer, title }: {
  label: string;
  value: string;
  valueClassName?: string;
  footer: ReactNode;
  title?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2.5 rounded-xl border bg-card px-[18px] py-4" title={title}>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      <div className={`truncate text-[26px] font-semibold leading-tight tracking-tight tabular-nums ${valueClassName ?? ""}`}>
        {value}
      </div>
      <div className="text-xs text-muted-foreground">{footer}</div>
    </div>
  );
}

function FooterRow({ label, value, className }: { label: ReactNode; value: string; className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-2 ${className ?? ""}`}>
      <span className="flex items-center gap-1.5 truncate">{label}</span>
      <span className="tabular-nums text-foreground">{value}</span>
    </div>
  );
}

export function KpiCards({ data, t }: { data: DashboardSummary; t: TFunction }) {
  const overdue = data.receivables.filter((r) => r.bucket === "overdue");
  const overdueCents = overdue.reduce((sum, r) => sum + r.expected_amount_cents, 0);
  const rate = data.contract_total_inclusive_cents > 0
    ? data.received_inclusive_cents / data.contract_total_inclusive_cents
    : 0;

  return (
    <section aria-label={t("dashboard.kpi")} className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
      <KpiCard
        label={t("dashboard.contractTotal")}
        value={formatCNY(data.contract_total_inclusive_cents)}
        footer={<FooterRow label={t("dashboard.revenueExclusive")} value={formatCNY(data.revenue_exclusive_cents)} />}
      />
      <KpiCard
        label={t("dashboard.received")}
        value={formatCNY(data.received_inclusive_cents)}
        footer={
          <div className="flex items-center gap-2.5">
            <Meter value={rate} max={1} className="flex-1" />
            <span className="tabular-nums">
              {t("payment.collectionRate")} <b className="font-semibold text-foreground">{(rate * 100).toFixed(1)}%</b>
            </span>
          </div>
        }
      />
      <KpiCard
        label={t("dashboard.outstanding")}
        value={formatCNY(data.outstanding_cents)}
        footer={overdue.length > 0 ? (
          <FooterRow
            className="text-negative [&_span]:text-negative"
            label={<><AlertCircle className="h-3 w-3" />{t("dashboard.overdueCount", { count: overdue.length })}</>}
            value={formatCNY(overdueCents)}
          />
        ) : t("dashboard.noOverdue")}
      />
      <KpiCard
        label={`${t("dashboard.netRealized")} · ${t("dashboard.netFormula")}`}
        title={t("dashboard.netFormula")}
        value={formatCNY(data.net_realized_cents)}
        valueClassName="text-primary-text"
        footer={<FooterRow label={t("dashboard.netPotentialScope")} value={formatCNY(data.net_potential_cents)} />}
      />
    </section>
  );
}

const CHART_HEIGHT = 180;

function YearBars({ year, max, t, onOpen }: {
  year: DashYearRow;
  max: number;
  t: TFunction;
  onOpen: (y: DashYearRow) => void;
}) {
  const px = (v: number) => Math.max(0, Math.round((v / max) * CHART_HEIGHT));
  const tip = `${year.year} · ${t("dashboard.netLabel")} ${formatCNY(year.net_cents)} · ${t("dashboard.receivedExc")} ${formatCNY(year.received_exclusive_cents)}`;
  return (
    <button
      type="button"
      title={`${tip}\n${t("dashboard.viewYearDetail")}`}
      aria-label={tip}
      onClick={() => onOpen(year)}
      className="group flex min-w-0 max-w-[140px] flex-1 flex-col items-center gap-2 rounded-md pt-1 transition-colors hover:bg-muted/60"
    >
      <div className="flex items-end gap-1" style={{ height: CHART_HEIGHT + 22 }}>
        <div className="flex flex-col items-center gap-1">
          <span className="whitespace-nowrap text-xs font-semibold tabular-nums">{formatCNYCompact(year.net_cents)}</span>
          <div className="w-[22px] rounded-t bg-primary" style={{ height: px(year.net_cents) }} />
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{formatCNYCompact(year.received_exclusive_cents)}</span>
          <div className="w-[22px] rounded-t bg-series-2" style={{ height: px(year.received_exclusive_cents) }} />
        </div>
      </div>
      <span className="w-full border-t border-strong pb-1 pt-1.5 text-center text-xs tabular-nums text-muted-foreground group-hover:text-foreground">
        {year.year}
      </span>
    </button>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-[3px] ${className}`} />
      {label}
    </span>
  );
}

export function YearChart({ data, t, onOpenYear, className }: {
  data: DashboardSummary;
  t: TFunction;
  onOpenYear: (y: DashYearRow) => void;
  className?: string;
}) {
  const years = [...data.by_year].sort((a, b) => a.year - b.year);
  const max = Math.max(1, ...years.map((y) => Math.max(y.net_cents, y.received_exclusive_cents)));
  return (
    <Panel
      className={className}
      title={t("dashboard.netByYear")}
      right={
        <div className="flex gap-3.5 text-xs text-muted-foreground">
          <LegendDot className="bg-primary" label={t("dashboard.netLabel")} />
          <LegendDot className="bg-series-2" label={t("dashboard.receivedExc")} />
        </div>
      }
      bodyClassName="px-6 pb-4 pt-5"
    >
      {years.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">{t("dashboard.empty")}</div>
      ) : (
        <div className="flex items-end justify-around gap-3 overflow-x-auto">
          {years.map((y) => <YearBars key={y.year} year={y} max={max} t={t} onOpen={onOpenYear} />)}
        </div>
      )}
    </Panel>
  );
}
