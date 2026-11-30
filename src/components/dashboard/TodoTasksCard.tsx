import { useEffect, useMemo, useState } from "react";
import type { TFunction } from "i18next";
import { Play, Pause, PlayCircle, CheckCircle, Archive, type LucideIcon } from "lucide-react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status-pill";
import { TASK_STATUS_BADGE_CLASS } from "@/components/tasks/StatusTransitionDialog";
import type { DashTaskRow } from "@/types";

const TODO_PAGE_SIZE = 12;

export type TodoTaskHandlers = {
  onOpen: (projectId: number) => void;
  onOpenTask: (projectId: number, taskId: number) => void;
  onStart: (row: DashTaskRow) => void;
  onPause: (row: DashTaskRow) => void;
  onResume: (row: DashTaskRow) => void;
  onComplete: (row: DashTaskRow) => void;
  onClose: (row: DashTaskRow) => void;
};

function ActionButton({ icon: Icon, title, onClick }: { icon: LucideIcon; title: string; onClick: () => void }) {
  return (
    <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" title={title} aria-label={title} onClick={onClick}>
      <Icon />
    </Button>
  );
}

function RowActions({ row, t, h }: { row: DashTaskRow; t: TFunction; h: TodoTaskHandlers }) {
  return (
    <div className="flex justify-end">
      {row.status === "todo" && <ActionButton icon={Play} title={t("task.startTitle")} onClick={() => h.onStart(row)} />}
      {row.status === "in_progress" && <ActionButton icon={Pause} title={t("task.pauseTitle")} onClick={() => h.onPause(row)} />}
      {row.status === "paused" && <ActionButton icon={PlayCircle} title={t("task.resumeTitle")} onClick={() => h.onResume(row)} />}
      {(row.status === "in_progress" || row.status === "paused") && (
        <ActionButton icon={CheckCircle} title={t("task.completeTitle")} onClick={() => h.onComplete(row)} />
      )}
      {row.status === "done" && <ActionButton icon={Archive} title={t("task.closeTitle")} onClick={() => h.onClose(row)} />}
    </div>
  );
}

function TodoRow({ row, t, h }: { row: DashTaskRow; t: TFunction; h: TodoTaskHandlers }) {
  return (
    <TableRow>
      <TableCell>
        <StatusPill className={TASK_STATUS_BADGE_CLASS[row.status]}>{t(`taskStatus.${row.status}`)}</StatusPill>
      </TableCell>
      <TableCell className="max-w-0 w-full">
        <button type="button" className="block max-w-full truncate text-left font-medium hover:underline" onClick={() => h.onOpenTask(row.project_id, row.task_id)}>
          {row.title}
        </button>
        <button type="button" className="block max-w-full truncate text-left text-xs text-muted-foreground hover:underline" onClick={() => h.onOpen(row.project_id)}>
          {row.project_name}
        </button>
      </TableCell>
      <TableCell className={row.assignee_name ? "whitespace-nowrap" : "whitespace-nowrap text-muted-foreground"}>
        {row.assignee_name ?? t("task.unassigned")}
      </TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums text-muted-foreground">
        {row.actual_hours > 0 ? `${row.actual_hours}h` : "—"}
        {row.estimated_hours != null && ` / ${row.estimated_hours}h`}
      </TableCell>
      <TableCell className={`whitespace-nowrap text-right tabular-nums ${row.overdue ? "text-negative" : ""}`}>
        {row.due_date ?? "—"}
      </TableCell>
      <TableCell><RowActions row={row} t={t} h={h} /></TableCell>
    </TableRow>
  );
}

function useTodoFilters(rows: DashTaskRow[]) {
  const [statusFilter, setStatusFilter] = useState("__active");
  const [assigneeFilter, setAssigneeFilter] = useState("__all");
  const [page, setPage] = useState(1);

  // Distinct assignees present in the current data drive the assignee dropdown.
  const { assigneeNames, hasUnassigned } = useMemo(() => {
    const names = new Set<string>();
    let unassigned = false;
    for (const r of rows) {
      if (r.assignee_name) names.add(r.assignee_name);
      else unassigned = true;
    }
    return { assigneeNames: [...names].sort(), hasUnassigned: unassigned };
  }, [rows]);

  const filtered = useMemo(
    () => rows.filter((r) => {
      if (statusFilter !== "__active" && r.status !== statusFilter) return false;
      if (assigneeFilter === "__unassigned") return r.assignee_name == null;
      if (assigneeFilter !== "__all") return r.assignee_name === assigneeFilter;
      return true;
    }),
    [rows, statusFilter, assigneeFilter],
  );

  useEffect(() => { setPage(1); }, [statusFilter, assigneeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / TODO_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * TODO_PAGE_SIZE, currentPage * TODO_PAGE_SIZE);

  return {
    statusFilter, setStatusFilter, assigneeFilter, setAssigneeFilter, setPage,
    assigneeNames, hasUnassigned, filtered, paged, currentPage, totalPages,
  };
}

// Filtering and pagination run client-side over the full non-closed task list.
export function TodoTasksCard({ rows, t, handlers, className }: {
  rows: DashTaskRow[];
  t: TFunction;
  handlers: TodoTaskHandlers;
  className?: string;
}) {
  const f = useTodoFilters(rows);

  const filters = (
    <div className="flex items-center gap-2">
      <Select value={f.statusFilter} onValueChange={f.setStatusFilter}>
        <SelectTrigger className="h-7 w-28 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__active">{t("task.activeStatuses")}</SelectItem>
          <SelectItem value="todo">{t("taskStatus.todo")}</SelectItem>
          <SelectItem value="in_progress">{t("taskStatus.in_progress")}</SelectItem>
          <SelectItem value="paused">{t("taskStatus.paused")}</SelectItem>
          <SelectItem value="done">{t("taskStatus.done")}</SelectItem>
        </SelectContent>
      </Select>
      <Select value={f.assigneeFilter} onValueChange={f.setAssigneeFilter}>
        <SelectTrigger className="h-7 w-28 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__all">{t("dashboard.allAssignees")}</SelectItem>
          {f.hasUnassigned && <SelectItem value="__unassigned">{t("task.unassigned")}</SelectItem>}
          {f.assigneeNames.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Panel
      className={className}
      title={<>{t("dashboard.todoTasks")} <span className="ml-1.5 text-xs font-normal tabular-nums text-muted-foreground">{f.filtered.length}</span></>}
      right={filters}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">{t("dashboard.status")}</TableHead>
            <TableHead>{t("dashboard.taskTitle")}</TableHead>
            <TableHead className="w-20">{t("dashboard.assignee")}</TableHead>
            <TableHead className="w-24 text-right">{t("dashboard.hours")}</TableHead>
            <TableHead className="w-24 text-right">{t("dashboard.taskDue")}</TableHead>
            <TableHead className="w-20"><span className="sr-only">{t("common.actions")}</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {f.filtered.length === 0 ? (
            <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">{t("dashboard.noTodoTasks")}</TableCell></TableRow>
          ) : f.paged.map((r) => <TodoRow key={r.task_id} row={r} t={t} h={handlers} />)}
        </TableBody>
      </Table>
      {f.filtered.length > TODO_PAGE_SIZE && (
        <div className="flex items-center justify-between border-t px-[18px] py-2 text-xs text-muted-foreground">
          <div>{t("pagination.info", { total: f.filtered.length, page: f.currentPage, pages: f.totalPages })}</div>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" disabled={f.currentPage <= 1} onClick={() => f.setPage((p) => Math.max(1, p - 1))}>{t("pagination.prev")}</Button>
            <Button size="sm" variant="outline" disabled={f.currentPage >= f.totalPages} onClick={() => f.setPage((p) => Math.min(f.totalPages, p + 1))}>{t("pagination.next")}</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
