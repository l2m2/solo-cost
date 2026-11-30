import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useCompanyStore } from "@/stores/company";
import { useDashboardStore } from "@/stores/dashboard";
import { useTasksStore } from "@/stores/tasks";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { FormDialogContent } from "@/components/ui/form-dialog";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusTransitionDialog } from "@/components/tasks/StatusTransitionDialog";
import { KpiCards, YearChart } from "@/components/dashboard/OverviewSection";
import { RankCard, ReceivablesCard, StatusCard } from "@/components/dashboard/SideCards";
import { TodoTasksCard } from "@/components/dashboard/TodoTasksCard";
import { call } from "@/lib/ipc";
import { formatCNY } from "@/lib/money";
import type { DashYearRow, DashTaskRow, Task } from "@/types";

// The year detail lists one row per receipt, but commission and net are only
// computed at project-year granularity. Split each project's whole-year
// commission/net across its receipts weighted by receipt amount, so a project
// with several payments in a year no longer repeats its full total on every
// row. The project's last receipt absorbs the rounding remainder, keeping each
// column's sum exactly equal to the project (and year) total.
function prorateYearReceipts(
  year: DashYearRow,
): { commission_cents: number; net_cents: number }[] {
  const projById = new Map(year.projects.map((p) => [p.project_id, p]));
  const totalByProject = new Map<number, number>();
  const remainingByProject = new Map<number, number>();
  for (const r of year.receipts) {
    totalByProject.set(
      r.project_id,
      (totalByProject.get(r.project_id) ?? 0) + r.amount_inclusive_cents,
    );
    remainingByProject.set(r.project_id, (remainingByProject.get(r.project_id) ?? 0) + 1);
  }
  const allocated = new Map<number, { commission: number; net: number }>();
  return year.receipts.map((r) => {
    const proj = projById.get(r.project_id);
    if (!proj) return { commission_cents: 0, net_cents: 0 };
    const total = totalByProject.get(r.project_id) ?? 0;
    const acc = allocated.get(r.project_id) ?? { commission: 0, net: 0 };
    const isLast = (remainingByProject.get(r.project_id) ?? 1) - 1 === 0;
    remainingByProject.set(r.project_id, (remainingByProject.get(r.project_id) ?? 1) - 1);
    let commission: number;
    let net: number;
    if (isLast || total === 0) {
      // Last receipt (or a degenerate zero-total project) takes the remainder.
      commission = proj.commission_cents - acc.commission;
      net = proj.net_cents - acc.net;
    } else {
      commission = Math.round((proj.commission_cents * r.amount_inclusive_cents) / total);
      net = Math.round((proj.net_cents * r.amount_inclusive_cents) / total);
    }
    allocated.set(r.project_id, {
      commission: acc.commission + commission,
      net: acc.net + net,
    });
    return { commission_cents: commission, net_cents: net };
  });
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currentId = useCompanyStore((s) => s.currentId);
  const { data, loadedForCompany, loadFor } = useDashboardStore();
  const updateTask = useTasksStore((s) => s.update);
  const setTaskStatus = useTasksStore((s) => s.setStatus);
  const [openYear, setOpenYear] = useState<DashYearRow | null>(null);
  const proratedReceipts = useMemo(
    () => (openYear ? prorateYearReceipts(openYear) : []),
    [openYear],
  );
  const [startingTask, setStartingTask] = useState<Task | null>(null);
  const [completingTask, setCompletingTask] = useState<Task | null>(null);
  const [pausingTask, setPausingTask] = useState<Task | null>(null);
  const [resumingTask, setResumingTask] = useState<Task | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Start/complete/pause/resume act directly from the dashboard: fetch the
  // full task (the dialog needs every field to build its update payload), then
  // open the shared transition dialog. On success the whole dashboard reloads.
  const openTaskAction = async (
    row: DashTaskRow,
    kind: "start" | "complete" | "pause" | "resume",
  ) => {
    try {
      const task = await call<Task>("get_task", { id: row.task_id });
      if (kind === "start") setStartingTask(task);
      else if (kind === "complete") setCompletingTask(task);
      else if (kind === "pause") setPausingTask(task);
      else setResumingTask(task);
    } catch (e: unknown) {
      toast.error(t("common.error", { msg: String(e) }));
    }
  };

  // Close (archive) a done task straight from the 待办 tab, then reload so it
  // drops out of the list.
  const closeTask = async (row: DashTaskRow) => {
    try {
      await setTaskStatus(row.task_id, { to: "closed" }, row.project_id);
      if (currentId != null) await loadFor(currentId);
    } catch (e: unknown) {
      toast.error(t("common.error", { msg: String(e) }));
    }
  };

  useEffect(() => {
    if (currentId != null && loadedForCompany !== currentId) loadFor(currentId);
  }, [currentId, loadedForCompany, loadFor]);

  if (currentId == null) {
    return <div className="text-sm text-muted-foreground">{t("dashboard.selectCompany")}</div>;
  }
  if (!data) {
    return <div className="text-sm text-muted-foreground">{t("dashboard.loading")}</div>;
  }

  const openProject = (projectId: number) => navigate(`/projects/${projectId}`);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("nav.dashboard")}
        description={t("dashboard.subtitle")}
        actions={
          <Button
            variant="outline"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true);
              try { await loadFor(currentId); }
              finally { setRefreshing(false); }
            }}
          >
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
            {t("dashboard.refresh")}
          </Button>
        }
      />

      <KpiCards data={data} t={t} />

      <div className="flex flex-wrap items-stretch gap-4">
        <YearChart data={data} t={t} onOpenYear={setOpenYear} className="flex-[3_1_480px]" />
        <ReceivablesCard data={data} t={t} onOpen={openProject} className="flex-[2_1_340px]" />
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <TodoTasksCard
          className="flex-[3_1_520px]"
          rows={data.todo_tasks}
          t={t}
          handlers={{
            onOpen: openProject,
            onOpenTask: (p, id) => navigate(`/projects/${p}/tasks/${id}`),
            onStart: (row) => openTaskAction(row, "start"),
            onPause: (row) => openTaskAction(row, "pause"),
            onResume: (row) => openTaskAction(row, "resume"),
            onComplete: (row) => openTaskAction(row, "complete"),
            onClose: closeTask,
          }}
        />
        <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-4">
          <StatusCard data={data} t={t} />
          <RankCard title={t("dashboard.topClients")} rows={data.top_clients} t={t} />
          <RankCard title={t("dashboard.topProjects")} rows={data.top_projects} t={t} />
        </div>
      </div>

      <Dialog open={!!openYear} onOpenChange={(o) => !o && setOpenYear(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{openYear ? t("dashboard.yearDetailTitle", { year: openYear.year }) : ""}</DialogTitle>
          </DialogHeader>
          {openYear && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2 rounded-lg border bg-muted/50 p-3 text-sm">
                <div className="space-y-0.5">
                  <div className="text-xs text-muted-foreground">{t("dashboard.received")}</div>
                  <div className="font-medium tabular-nums">{formatCNY(openYear.received_inclusive_cents)}</div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs text-muted-foreground">{t("financial.generalCost")}</div>
                  <div className="font-medium tabular-nums">−{formatCNY(openYear.general_cost_cents)}</div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs text-muted-foreground">{t("financial.commission")}</div>
                  <div className="font-medium tabular-nums">−{formatCNY(openYear.commission_cents)}</div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs text-muted-foreground">{t("dashboard.netLabel")}</div>
                  <div className="text-lg font-semibold tabular-nums text-primary-text">{formatCNY(openYear.net_cents)}</div>
                </div>
              </div>
              <Table compact>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-32">{t("dashboard.project")}</TableHead>
                    <TableHead className="min-w-24">{t("payment.name")}</TableHead>
                    <TableHead className="text-right w-32">{t("payment.actualAmount")}</TableHead>
                    <TableHead className="w-28">{t("dashboard.dueDate")}</TableHead>
                    <TableHead className="text-right w-28">{t("financial.commission")}</TableHead>
                    <TableHead className="text-right w-28">{t("dashboard.netLabel")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {openYear.receipts.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="p-4 text-sm text-muted-foreground">{t("dashboard.empty")}</TableCell></TableRow>
                  ) : openYear.receipts.map((r, i) => {
                    const proj = openYear.projects.find((p) => p.project_id === r.project_id);
                    const share = proratedReceipts[i];
                    return (
                      <TableRow key={i}>
                        <TableCell className="font-medium">{r.project_name}</TableCell>
                        <TableCell className="text-muted-foreground">{r.name}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCNY(r.amount_inclusive_cents)}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{r.received_at}</TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{proj ? formatCNY(share.commission_cents) : "—"}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums text-primary-text">{proj ? formatCNY(share.net_cents) : "—"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!startingTask} onOpenChange={(o) => !o && setStartingTask(null)}>
        <FormDialogContent>
          <DialogHeader><DialogTitle>{t("task.startTitle")}</DialogTitle></DialogHeader>
          {startingTask && (
            <StatusTransitionDialog
              task={startingTask}
              mode="start"
              onSubmit={async (input, change) => {
                try {
                  await updateTask(startingTask.id, input, startingTask.project_id, change);
                  setStartingTask(null);
                  if (currentId != null) await loadFor(currentId);
                } catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
              onCancel={() => setStartingTask(null)}
            />
          )}
        </FormDialogContent>
      </Dialog>

      <Dialog open={!!pausingTask} onOpenChange={(o) => !o && setPausingTask(null)}>
        <FormDialogContent>
          <DialogHeader><DialogTitle>{t("task.pauseTitle")}</DialogTitle></DialogHeader>
          {pausingTask && (
            <StatusTransitionDialog
              task={pausingTask}
              mode="pause"
              onSubmit={async (_input, change) => {
                try {
                  await setTaskStatus(pausingTask.id, change, pausingTask.project_id);
                  setPausingTask(null);
                  if (currentId != null) await loadFor(currentId);
                } catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
              onCancel={() => setPausingTask(null)}
            />
          )}
        </FormDialogContent>
      </Dialog>

      <Dialog open={!!resumingTask} onOpenChange={(o) => !o && setResumingTask(null)}>
        <FormDialogContent>
          <DialogHeader><DialogTitle>{t("task.resumeTitle")}</DialogTitle></DialogHeader>
          {resumingTask && (
            <StatusTransitionDialog
              task={resumingTask}
              mode="resume"
              onSubmit={async (_input, change) => {
                try {
                  await setTaskStatus(resumingTask.id, change, resumingTask.project_id);
                  setResumingTask(null);
                  if (currentId != null) await loadFor(currentId);
                } catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
              onCancel={() => setResumingTask(null)}
            />
          )}
        </FormDialogContent>
      </Dialog>

      <Dialog open={!!completingTask} onOpenChange={(o) => !o && setCompletingTask(null)}>
        <FormDialogContent>
          <DialogHeader><DialogTitle>{t("task.completeTitle")}</DialogTitle></DialogHeader>
          {completingTask && (
            <StatusTransitionDialog
              task={completingTask}
              mode="complete"
              existingHours={completingTask.actual_hours}
              onSubmit={async (input, change) => {
                try {
                  await updateTask(completingTask.id, input, completingTask.project_id, change);
                  setCompletingTask(null);
                  if (currentId != null) await loadFor(currentId);
                } catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
              onCancel={() => setCompletingTask(null)}
            />
          )}
        </FormDialogContent>
      </Dialog>
    </div>
  );
}
