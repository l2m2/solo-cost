import type { TFunction } from "i18next";
import { Panel } from "@/components/ui/panel";
import { Meter } from "@/components/ui/meter";
import { StatusPill } from "@/components/ui/status-pill";
import { formatCNY } from "@/lib/money";
import { statusBadgeClass, statusLabel } from "@/lib/status";
import { daysBetween, todayIso } from "@/lib/time";
import type { DashboardSummary, DashReceivableRow, RankRow } from "@/types";

function ReceivableRow({ row, t, onOpen }: { row: DashReceivableRow; t: TFunction; onOpen: (projectId: number) => void }) {
  const overdueDays = row.bucket === "overdue" ? daysBetween(row.expected_date, todayIso()) : 0;
  return (
    <button
      type="button"
      onClick={() => onOpen(row.project_id)}
      className="flex w-full items-center gap-3 px-[18px] py-2 text-left transition-colors hover:bg-muted/60"
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium">{row.project_name} · {row.name}</div>
        <div className={`truncate text-xs tabular-nums ${row.bucket === "overdue" ? "text-negative" : "text-muted-foreground"}`}>
          {row.bucket === "overdue"
            ? t("dashboard.overdueDays", { date: row.expected_date, days: overdueDays })
            : t("dashboard.expectedOn", { date: row.expected_date })}
          {row.client_name ? ` · ${row.client_name}` : ""}
        </div>
      </div>
      <div className="text-right">
        <div className="text-[13px] font-semibold tabular-nums">{formatCNY(row.outstanding_cents)}</div>
        {row.outstanding_cents < row.expected_amount_cents && (
          <div className="text-xs text-muted-foreground tabular-nums">
            {t("dashboard.partialOf", { expected: formatCNY(row.expected_amount_cents) })}
          </div>
        )}
      </div>
    </button>
  );
}

const BUCKETS = ["overdue", "soon", "future"] as const;

export function ReceivablesCard({ data, t, onOpen, className }: {
  data: DashboardSummary;
  t: TFunction;
  onOpen: (projectId: number) => void;
  className?: string;
}) {
  return (
    <Panel
      className={className}
      title={t("dashboard.tabReceivables")}
      right={
        <span className="text-xs text-muted-foreground tabular-nums">
          {t("dashboard.receivablesOutstanding")}{" "}
          <b className="font-semibold text-foreground">{formatCNY(data.receivables_outstanding_cents)}</b>
        </span>
      }
      bodyClassName="max-h-[340px] overflow-y-auto py-1.5"
    >
      {data.receivables.length === 0 && (
        <div className="py-10 text-center text-sm text-muted-foreground">{t("dashboard.noReceivables")}</div>
      )}
      {BUCKETS.map((bucket) => {
        const rows = data.receivables.filter((r) => r.bucket === bucket);
        if (rows.length === 0) return null;
        return (
          <div key={bucket}>
            <div className={`px-[18px] pb-1 pt-2.5 text-xs font-medium ${bucket === "overdue" ? "text-negative" : "text-muted-foreground"}`}>
              {t(`dashboard.bucket.${bucket}`)} · {rows.length}
            </div>
            {rows.map((r, i) => <ReceivableRow key={`${bucket}-${i}`} row={r} t={t} onOpen={onOpen} />)}
          </div>
        );
      })}
    </Panel>
  );
}

export function StatusCard({ data, t }: { data: DashboardSummary; t: TFunction }) {
  const total = data.by_status.reduce((sum, s) => sum + s.count, 0);
  const maxCount = Math.max(1, ...data.by_status.map((s) => s.count));
  return (
    <Panel
      title={t("dashboard.statusDist")}
      right={<span className="text-xs text-muted-foreground tabular-nums">{t("dashboard.statusTotal", { count: total })}</span>}
      bodyClassName="space-y-2.5 px-[18px] py-3.5"
    >
      {data.by_status.length === 0 && <div className="text-sm text-muted-foreground">{t("dashboard.empty")}</div>}
      {data.by_status.map((s) => (
        <div
          key={s.status}
          className="grid grid-cols-[112px_1fr_28px] items-center gap-2.5 text-[13px]"
          title={formatCNY(s.contract_inclusive_cents)}
        >
          <StatusPill className={statusBadgeClass(s.status)}>{statusLabel(s.status)}</StatusPill>
          <Meter value={s.count} max={maxCount} fillClassName="bg-strong" />
          <span className="text-right tabular-nums">{s.count}</span>
        </div>
      ))}
      {data.archived_count > 0 && (
        <p className="text-xs text-muted-foreground">{t("lifecycle.archivedCount", { count: data.archived_count })}</p>
      )}
    </Panel>
  );
}

export function RankCard({ title, rows, t }: { title: string; rows: RankRow[]; t: TFunction }) {
  return (
    <Panel title={title} bodyClassName="px-[18px] py-2">
      {rows.length === 0 && <div className="py-3 text-sm text-muted-foreground">{t("dashboard.empty")}</div>}
      <ol className="space-y-0.5">
        {rows.map((r, i) => (
          <li
            key={r.id}
            className="flex items-center gap-2.5 py-1.5 text-[13px]"
            title={`${t("dashboard.receivedLabel")} ${formatCNY(r.received_inclusive_cents)}`}
          >
            <span className="w-3.5 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <span className="font-semibold tabular-nums">{formatCNY(r.net_cents)}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
