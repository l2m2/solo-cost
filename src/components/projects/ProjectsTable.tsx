import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { MoreHorizontal } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/ui/meter";
import { StatusPill } from "@/components/ui/status-pill";
import { formatCNY } from "@/lib/money";
import { statusBadgeClass, statusLabel } from "@/lib/status";
import { daysBetween, todayIso } from "@/lib/time";
import type { Project, ProjectListStats } from "@/types";

export type ProjectRowActions = {
  onEdit: (p: Project) => void;
  onArchive: (p: Project) => void;
  onDelete: (p: Project) => void;
};

function CollectionCell({ stats }: { stats?: ProjectListStats }) {
  if (!stats || stats.expected_payment_cents === 0) return <span className="text-muted-foreground">—</span>;
  const pct = Math.round(stats.collection_rate * 100);
  const done = stats.collection_rate >= 1;
  return (
    <div className="flex items-center gap-2">
      <Meter value={stats.collection_rate} max={1} className="w-20" fillClassName={done ? "bg-positive" : "bg-primary"} />
      <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{pct}%</span>
    </div>
  );
}

function ProfitCell({ project, stats }: { project: Project; stats?: ProjectListStats }) {
  if (!stats || stats.revenue_tax_exclusive_cents === 0 || project.status === "negotiating") {
    return <span className="text-muted-foreground">—</span>;
  }
  const pct = (stats.profit_rate * 100).toFixed(1);
  return <span className={stats.profit_rate < 0 ? "text-negative" : undefined}>{pct}%</span>;
}

function NextPaymentCell({ stats, t }: { stats?: ProjectListStats; t: TFunction }) {
  if (!stats || stats.expected_payment_cents === 0) {
    return <span className="text-xs text-muted-foreground">{t("project.noPayments")}</span>;
  }
  const next = stats.next_payment;
  if (!next) return <span className="text-xs text-positive">{t("project.settledAll")}</span>;
  const overdueDays = next.expected_date ? daysBetween(next.expected_date, todayIso()) : 0;
  return (
    <div className="min-w-0">
      <div className="truncate tabular-nums">{next.name} {formatCNY(next.expected_amount_cents)}</div>
      {next.expected_date && (
        <div className={`text-xs tabular-nums ${overdueDays > 0 ? "text-negative" : "text-muted-foreground"}`}>
          {overdueDays > 0
            ? t("dashboard.overdueDays", { date: next.expected_date, days: overdueDays })
            : t("dashboard.expectedOn", { date: next.expected_date })}
        </div>
      )}
    </div>
  );
}

function RowMenu({ project, actions, t }: { project: Project; actions: ProjectRowActions; t: TFunction }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" aria-label={`${project.name} · ${t("lifecycle.more")}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => actions.onEdit(project)}>{t("project.edit")}</DropdownMenuItem>
        {!project.is_archived && (
          <DropdownMenuItem onSelect={() => actions.onArchive(project)}>{t("lifecycle.archive")}</DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => actions.onDelete(project)}>
          {t("project.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProjectRow({ project: p, stats, actions }: { project: Project; stats?: ProjectListStats; actions: ProjectRowActions }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <TableRow
      className="cursor-pointer"
      onClick={(e) => {
        // Links, buttons and the menu portal handle their own clicks.
        if (e.target instanceof Element && e.target.closest("a, button, [role=menuitem]")) return;
        navigate(`/projects/${p.id}`);
      }}
    >
      <TableCell className="max-w-0 w-full">
        <Link to={`/projects/${p.id}`} className="block truncate font-semibold hover:underline">{p.name}</Link>
        <div className="truncate text-xs text-muted-foreground">{p.client_name ?? "—"}</div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1.5">
          <StatusPill className={statusBadgeClass(p.status)}>{statusLabel(p.status)}</StatusPill>
          {p.is_archived && <StatusPill className={statusBadgeClass("archived")}>{statusLabel("archived")}</StatusPill>}
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums">
        {formatCNY(p.contract_amount_cents)}
        {!p.contract_amount_is_tax_inclusive && (
          <div className="text-xs text-muted-foreground">{t("project.taxExclusiveShort")}</div>
        )}
      </TableCell>
      <TableCell><CollectionCell stats={stats} /></TableCell>
      <TableCell className="text-right tabular-nums"><ProfitCell project={p} stats={stats} /></TableCell>
      <TableCell className="max-w-[220px]"><NextPaymentCell stats={stats} t={t} /></TableCell>
      <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">{p.end_date ?? "—"}</TableCell>
      <TableCell><RowMenu project={p} actions={actions} t={t} /></TableCell>
    </TableRow>
  );
}

export function ProjectsTable({ projects, stats, actions }: {
  projects: Project[];
  stats: Map<number, ProjectListStats>;
  actions: ProjectRowActions;
}) {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>{t("project.title")}</TableHead>
            <TableHead className="w-32">{t("task.status")}</TableHead>
            <TableHead className="text-right">{t("project.colContract")}</TableHead>
            <TableHead className="w-36">{t("project.colCollection")}</TableHead>
            <TableHead className="text-right">{t("project.colProfitRate")}</TableHead>
            <TableHead>{t("project.colNextPayment")}</TableHead>
            <TableHead>{t("project.colDue")}</TableHead>
            <TableHead className="w-10"><span className="sr-only">{t("common.actions")}</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((p) => <ProjectRow key={p.id} project={p} stats={stats.get(p.id)} actions={actions} />)}
        </TableBody>
      </Table>
    </div>
  );
}
