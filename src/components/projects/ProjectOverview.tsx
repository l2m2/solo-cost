import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/ui/meter";
import { Panel } from "@/components/ui/panel";
import { formatCNY } from "@/lib/money";
import { daysBetween, todayIso } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ContractPayment, ModuleLaborStat, PaymentStatus, Project, ProjectFinancialSummary } from "@/types";

const money = (value?: number) => (value == null ? "—" : formatCNY(value));
const percent = (value?: number, digits = 1) => (value == null ? "—" : `${(value * 100).toFixed(digits)}%`);

function KpiCell({ label, value, children, className, valueClassName }: {
  label: string;
  value: string;
  children?: ReactNode;
  className?: string;
  valueClassName?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5 px-5 py-4", className)}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn("truncate text-[22px] font-semibold leading-tight tracking-tight tabular-nums", valueClassName)}>{value}</span>
      <div className="text-xs text-muted-foreground tabular-nums">{children}</div>
    </div>
  );
}

export function ProjectKpiStrip({ financial }: { financial: ProjectFinancialSummary | null }) {
  const { t } = useTranslation();
  const f = financial;
  return (
    <section
      aria-label={t("financial.incomeDetail")}
      className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] overflow-hidden rounded-xl border bg-card [&>*+*]:border-l"
    >
      <KpiCell label={t("financial.contractInclusive")} value={money(f?.revenue_tax_inclusive_cents)}>
        {t("financial.revenueExclusive")} {money(f?.revenue_tax_exclusive_cents)}
      </KpiCell>
      <KpiCell label={t("financial.actualPayment")} value={money(f?.actual_payment_cents)}>
        <div className="flex items-center gap-2">
          <Meter value={f?.collection_rate ?? 0} max={1} className="flex-1" />
          <span>{percent(f?.collection_rate)}</span>
        </div>
      </KpiCell>
      <KpiCell label={t("financial.totalCost")} value={money(f?.total_cost_cents)}>
        {t("financial.laborCost")} {money(f?.labor_cost_cents)} · {t("financial.generalCost")} {money(f?.general_cost_cents)}
        {f && f.commission_cents > 0 && ` · ${t("financial.commission")} ${money(f.commission_cents)}`}
      </KpiCell>
      <KpiCell label={t("dashboard.netRealized")} value={money(f?.net_realized_cents)}>
        {t("dashboard.netFormula")}
      </KpiCell>
      <KpiCell
        label={t("financial.grossProfit")}
        value={money(f?.gross_profit_cents)}
        className="bg-primary-soft"
        valueClassName={f && f.gross_profit_cents < 0 ? "text-negative" : "text-primary-text"}
      >
        {t("financial.profitRate")} <b className="font-semibold text-foreground">{percent(f?.profit_rate)}</b>
      </KpiCell>
    </section>
  );
}

function PaymentMarker({ status, overdue }: { status: PaymentStatus; overdue: boolean }) {
  if (status === "received" || status === "settled") {
    return (
      <span
        className={cn(
          "mt-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full text-background",
          status === "received" ? "bg-positive" : "bg-muted-foreground",
        )}
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span
        className={cn(
          "relative ml-0.5 mt-1 h-3.5 w-3.5 overflow-hidden rounded-full border-2",
          overdue ? "border-negative" : "border-warning",
        )}
      >
        <span className={cn("absolute inset-y-0 left-0 w-1/2", overdue ? "bg-negative" : "bg-warning")} />
      </span>
    );
  }
  return <span className={cn("ml-0.5 mt-1 h-3.5 w-3.5 rounded-full border-2", overdue ? "border-negative" : "border-strong")} />;
}

function paymentSubtitle(p: ContractPayment, t: TFunction): { text: string; overdue: boolean } {
  if (p.status === "received" || p.status === "settled") {
    const expected = p.expected_date ? `${t("payment.expectedDate")} ${p.expected_date} · ` : "";
    const received = p.actual_received_at ? `${t("payment.actualReceivedAt")} ${p.actual_received_at}` : "";
    const settled = p.status === "settled" ? ` · ${t("payment.statusLabels.settled")}` : "";
    return { text: `${expected}${received}${settled}` || "—", overdue: false };
  }
  const progress = p.status === "partial"
    ? `${t("payment.receivedOf", { received: formatCNY(p.actual_amount_cents ?? 0), expected: formatCNY(p.expected_amount_cents) })} · `
    : "";
  if (!p.expected_date) return { text: progress ? progress.slice(0, -3) : "—", overdue: false };
  const days = daysBetween(p.expected_date, todayIso());
  return days > 0
    ? { text: progress + t("dashboard.overdueDays", { date: p.expected_date, days }), overdue: true }
    : { text: progress + t("dashboard.expectedOn", { date: p.expected_date }), overdue: false };
}

// Collected nodes show what came in; open nodes show what is still due.
function paymentDisplayAmount(p: ContractPayment): number {
  if (p.status === "received" || p.status === "settled") return p.actual_amount_cents ?? 0;
  return p.outstanding_cents;
}

export function PaymentsOverview({ payments, financial, onManage }: {
  payments: ContractPayment[];
  financial: ProjectFinancialSummary | null;
  onManage: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Panel
      title={t("payment.title")}
      right={
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("payment.expectedLabel")} {money(financial?.expected_payment_cents)}
          </span>
          <Button size="sm" variant="outline" onClick={onManage}>{t("project.managePayments")}</Button>
        </div>
      }
      bodyClassName="px-[18px] py-2"
    >
      {payments.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t("payment.empty")}</p>}
      <ol className="divide-y">
        {payments.map((p) => {
          const sub = paymentSubtitle(p, t);
          return (
            <li key={p.id} className="grid grid-cols-[20px_1fr_auto] items-start gap-3 py-2.5">
              <PaymentMarker status={p.status} overdue={sub.overdue} />
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium">{p.name}</div>
                <div className={cn("truncate text-xs tabular-nums", sub.overdue ? "text-negative" : "text-muted-foreground")}>{sub.text}</div>
              </div>
              <span className="text-[13px] font-semibold tabular-nums">
                {formatCNY(paymentDisplayAmount(p))}
              </span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function StatementLine({ label, value, strong, muted, className }: {
  label: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-1.5 text-[13px]", className)}>
      <span className={muted ? "text-muted-foreground" : strong ? "font-semibold" : undefined}>{label}</span>
      <span className={cn("tabular-nums", strong && "font-semibold")}>{value}</span>
    </div>
  );
}

export function ProfitStatement({ project, financial }: { project: Project; financial: ProjectFinancialSummary | null }) {
  const { t } = useTranslation();
  const f = financial;
  const minus = (v?: number) => (v == null ? "—" : `−${formatCNY(v)}`);
  let commissionNote = "";
  if (project.commission_mode === "rate") {
    commissionNote = t("financial.commissionRateFootnote", { rate: percent(project.commission_rate ?? 0, 2) });
  } else if (project.commission_mode === "fixed") {
    commissionNote = t(project.commission_settled ? "financial.commissionFixedSettled" : "financial.commissionFixedUnsettled",
      { amount: formatCNY(project.commission_amount_cents ?? 0) });
  }
  return (
    <Panel
      title={t("project.profitStatement")}
      right={<span className="text-xs text-muted-foreground">
        {t(project.contract_amount_is_tax_inclusive ? "financial.inclusiveContract" : "financial.exclusiveContract")}
      </span>}
      bodyClassName="px-[18px] pb-3.5 pt-1.5"
    >
      <StatementLine muted label={t("financial.revenueInclusive")} value={money(f?.revenue_tax_inclusive_cents)} />
      <StatementLine muted label={`${t("financial.tax")} ${percent(project.tax_rate, 2)}`} value={minus(f?.tax_amount_cents)} />
      <StatementLine strong className="border-t" label={t("financial.revenueExclusive")} value={money(f?.revenue_tax_exclusive_cents)} />
      <StatementLine muted label={t("financial.laborCost")} value={minus(f?.labor_cost_cents)} />
      <StatementLine muted label={t("financial.generalCost")} value={minus(f?.general_cost_cents)} />
      {project.commission_mode !== "none" && (
        <StatementLine muted label={t("financial.commission")} value={minus(f?.commission_cents)} />
      )}
      <div className="mt-1 flex items-baseline justify-between gap-3 border-t-[1.5px] border-foreground pt-2.5 text-[13px]">
        <span className="font-semibold">{t("financial.grossProfit")}</span>
        <span className={cn("text-base font-semibold tabular-nums", f && f.gross_profit_cents < 0 ? "text-negative" : "text-primary-text")}>
          {money(f?.gross_profit_cents)}
        </span>
      </div>
      {commissionNote && <p className="mt-2 text-xs text-muted-foreground">{t("financial.commission")}：{commissionNote}</p>}
    </Panel>
  );
}

function CostLegend({ swatch, label, value, total }: { swatch: string; label: string; value: number; total: number }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-[13px]">
      <span className="flex items-center gap-2"><span className={cn("h-2.5 w-2.5 rounded-[3px]", swatch)} />{label}</span>
      <span className="tabular-nums">
        {formatCNY(value)} <span className="text-xs text-muted-foreground">{total > 0 ? percent(value / total) : "—"}</span>
      </span>
    </div>
  );
}

export function CostBreakdown({ financial, modules }: { financial: ProjectFinancialSummary | null; modules: ModuleLaborStat[] }) {
  const { t } = useTranslation();
  const labor = financial?.labor_cost_cents ?? 0;
  const general = financial?.general_cost_cents ?? 0;
  const commission = financial?.commission_cents ?? 0;
  const total = labor + general + commission;
  const segments = [
    { key: "labor", value: labor, swatch: "bg-primary", label: t("financial.laborCost") },
    { key: "general", value: general, swatch: "bg-series-2", label: t("financial.generalCost") },
    { key: "commission", value: commission, swatch: "bg-strong", label: t("financial.commission") },
  ].filter((s) => s.value > 0);
  const maxModule = Math.max(1, ...modules.map((m) => m.cost_cents));
  const totalHours = modules.reduce((sum, m) => sum + m.hours, 0);

  return (
    <Panel title={t("financial.costDetail")} right={<span className="text-xs tabular-nums text-muted-foreground">{formatCNY(total)}</span>} bodyClassName="space-y-3.5 px-[18px] py-4">
      {total > 0 && (
        <div role="img" aria-label={segments.map((s) => `${s.label} ${percent(s.value / total)}`).join("，")} className="flex h-2.5 gap-0.5 overflow-hidden rounded">
          {segments.map((s) => <div key={s.key} className={s.swatch} style={{ flex: s.value }} />)}
        </div>
      )}
      <div>
        {segments.length === 0 && <p className="text-sm text-muted-foreground">{t("dashboard.empty")}</p>}
        {segments.map((s) => <CostLegend key={s.key} swatch={s.swatch} label={s.label} value={s.value} total={total} />)}
      </div>
      {modules.length > 0 && (
        <div className="border-t pt-3">
          <div className="mb-2 flex justify-between text-xs text-muted-foreground">
            <span>{t("financial.laborByModule")}</span>
            <span className="tabular-nums">{totalHours}h</span>
          </div>
          <div className="grid grid-cols-[minmax(0,88px)_1fr_auto] items-center gap-x-2.5 gap-y-2 text-[13px]">
            {modules.map((m) => [
              <span key={`n${m.module_id}`} className="truncate">{m.module_name ?? t("module.unassigned")}</span>,
              <Meter key={`b${m.module_id}`} value={m.cost_cents} max={maxModule} fillClassName="bg-strong" />,
              <span key={`v${m.module_id}`} className="tabular-nums">{m.hours}h · {formatCNY(m.cost_cents)}</span>,
            ])}
          </div>
        </div>
      )}
    </Panel>
  );
}
