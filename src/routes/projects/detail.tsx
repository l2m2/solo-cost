import { useEffect, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirm";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { formatCNY } from "@/lib/money";
import { todayIso } from "@/lib/time";
import { statusBadgeClass, statusLabel } from "@/lib/status";
import { call } from "@/lib/ipc";
import { useCompanyStore } from "@/stores/company";
import { useCategoriesStore } from "@/stores/categories";
import { useCostsStore } from "@/stores/costs";
import { usePaymentsStore } from "@/stores/payments";
import { LifecycleActions, StatusTimeline } from "./lifecycle";
import { useFinancialStore } from "@/stores/financial";
import { FormDialogContent, useFormDialog } from "@/components/ui/form-dialog";
import { Panel } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status-pill";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  CostBreakdown, PaymentsOverview, ProfitStatement, ProjectKpiStrip,
} from "@/components/projects/ProjectOverview";
import { useModuleStatsStore } from "@/stores/moduleStats";
import TasksPanel from "@/routes/projects/tasks/panel";
import type {
  CostEntry, CostEntryInput, ContractPayment, ModuleLaborStat, PaymentInput, PaymentReceipt, PaymentStatus, Project, ReceiptInput,
} from "@/types";

// Stable fallbacks so zustand selectors do not return a fresh [] each render.
const EMPTY_PAYMENTS: ContractPayment[] = [];
const EMPTY_MODULE_STATS: ModuleLaborStat[] = [];

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const pid = id ? Number(id) : NaN;
  const currentCompanyId = useCompanyStore((s) => s.currentId);
  const { loadedForCompany, loadFor: loadCats } = useCategoriesStore();
  const { loadFor: loadCosts } = useCostsStore();
  const [project, setProject] = useState<Project | null>(null);

  // A ?task= deep link targets the tasks tab. Radix unmounts inactive tab
  // content, so without this the panel that consumes the param never mounts
  // and the link silently does nothing but open the project.
  const [detailSearchParams] = useSearchParams();
  const [tab, setTab] = useState(() =>
    detailSearchParams.get("task") ? "tasks" : "overview"
  );
  // The initializer covers a fresh mount; this covers arriving at the same
  // project that is already open, where the route does not remount.
  useEffect(() => {
    if (detailSearchParams.get("task")) setTab("tasks");
  }, [detailSearchParams]);

  useEffect(() => {
    if (Number.isNaN(pid)) return;
    call<Project>("get_project", { id: pid })
      .then(setProject)
      .catch((e: unknown) => {
        toast.error(t("common.error", { msg: String(e) }));
        navigate("/projects");
      });
  }, [pid, navigate, t]);

  useEffect(() => {
    if (project && currentCompanyId === project.company_id && loadedForCompany !== currentCompanyId) {
      loadCats(currentCompanyId);
    }
  }, [project, currentCompanyId, loadedForCompany, loadCats]);

  useEffect(() => {
    if (!Number.isNaN(pid)) loadCosts(pid);
  }, [pid, loadCosts]);

  const financial = useFinancialStore((s) => s.byProject[pid] ?? null);
  const refreshFinancial = useFinancialStore((s) => s.refresh);

  useEffect(() => {
    if (!Number.isNaN(pid)) refreshFinancial(pid);
  }, [pid, refreshFinancial]);

  // I-2 fix: navigate away when current company no longer matches the open project
  useEffect(() => {
    if (project && currentCompanyId != null && project.company_id !== currentCompanyId) {
      navigate("/projects", { replace: true });
    }
  }, [project, currentCompanyId, navigate]);

  const payments = usePaymentsStore((s) => s.byProject[pid] ?? EMPTY_PAYMENTS);
  const loadPayments = usePaymentsStore((s) => s.loadFor);
  const moduleStats = useModuleStatsStore((s) => s.byProject[pid] ?? EMPTY_MODULE_STATS);
  const refreshModuleStats = useModuleStatsStore((s) => s.refresh);

  useEffect(() => {
    if (Number.isNaN(pid)) return;
    loadPayments(pid).catch((e: unknown) => toast.error(t("common.error", { msg: String(e) })));
    refreshModuleStats(pid).catch((e: unknown) => toast.error(t("common.error", { msg: String(e) })));
  }, [pid, loadPayments, refreshModuleStats, t]);

  if (!project) return null;

  const meta = [
    project.client_name && <span key="client">{t("project.client")} {project.client_name}</span>,
    (project.start_date || project.end_date) && (
      <span key="dates">{project.start_date ?? "—"} → {project.end_date ?? "—"}</span>
    ),
    project.actual_delivered_at && <span key="delivered">{t("project.deliveredOn", { date: project.actual_delivered_at })}</span>,
    <span key="tax">
      {t(project.contract_amount_is_tax_inclusive ? "project.taxInclusiveShort" : "project.taxExclusiveShort")} · {(project.tax_rate * 100).toFixed(2)}%
    </span>,
    project.commission_mode !== "none" && (
      <span key="commission">{t("project.commissionShort")} {t(`commissionMode.${project.commission_mode}`)}</span>
    ),
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <nav aria-label="breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link to="/projects" className="hover:text-foreground">{t("project.title")}</Link>
        <span aria-hidden>/</span>
        <span className="truncate text-foreground">{project.name}</span>
      </nav>

      <PageHeader
        title={project.name}
        badge={<>
          <StatusPill className={statusBadgeClass(project.status)}>{statusLabel(project.status)}</StatusPill>
          {project.is_archived && <StatusPill className={statusBadgeClass("archived")}>{statusLabel("archived")}</StatusPill>}
        </>}
        description={<div className="flex flex-wrap gap-x-3.5 gap-y-1 tabular-nums">{meta}</div>}
        actions={<LifecycleActions key={project.id} project={project} financial={financial} onChange={setProject} />}
      />

      <ProjectKpiStrip financial={financial} />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">{t("project.tabOverview")}</TabsTrigger>
          <TabsTrigger value="tasks">{t("project.tabTasks")}</TabsTrigger>
          <TabsTrigger value="costs">{t("project.tabCosts")}</TabsTrigger>
          <TabsTrigger value="payments">
            {t("project.tabPayments")}
            {payments.length > 0 && <span className="text-xs font-normal tabular-nums text-muted-foreground">{payments.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="attachments" disabled>{t("project.tabAttachments")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-4">
              <PaymentsOverview payments={payments} financial={financial} onManage={() => setTab("payments")} />
              <ProfitStatement project={project} financial={financial} />
            </div>
            <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-4">
              <CostBreakdown financial={financial} modules={moduleStats} />
              <StatusTimeline project={project} />
              {project.notes && (
                <Panel title={t("project.notes")} bodyClassName="px-[18px] py-3.5">
                  <p className="whitespace-pre-wrap break-words text-[13px]">{project.notes}</p>
                </Panel>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="costs">
          <CostsPanel projectId={project.id} />
        </TabsContent>

        <TabsContent value="payments">
          <PaymentsPanel projectId={project.id} />
        </TabsContent>

        <TabsContent value="tasks">
          <TasksPanel projectId={project.id} companyId={project.company_id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CostsPanel({ projectId }: { projectId: number }) {
  const { t } = useTranslation();
  const { list: cats } = useCategoriesStore();
  const { entriesByProject, summaryByProject, create, update, remove } = useCostsStore();
  const entries = entriesByProject[projectId] ?? [];
  const summary = summaryByProject[projectId];
  const [openNew, setOpenNew] = useState(false);
  const [editing, setEditing] = useState<CostEntry | null>(null);

  const findCatName = (cid: number) => cats.find((c) => c.id === cid)?.name ?? `#${cid}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm">
          {t("cost.totalLabel")}：<span className="font-semibold">{formatCNY(summary?.total_cents ?? 0)}</span>
        </div>
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild><Button>{t("cost.add")}</Button></DialogTrigger>
          <FormDialogContent>
            <DialogHeader><DialogTitle>{t("cost.add")}</DialogTitle></DialogHeader>
            <CostForm
              cats={cats}
              onCancel={() => setOpenNew(false)}
              onSubmit={async (input) => {
                try { await create(projectId, input); setOpenNew(false); }
                catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
            />
          </FormDialogContent>
        </Dialog>
      </div>

      {summary && summary.by_category.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">按科目汇总</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {summary.by_category.map((b) => (
                <div key={b.category_id} className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{b.category_name}</span>
                  <span className="font-medium">{formatCNY(b.total_cents)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {entries.length === 0 ? (
        <Card><CardContent className="p-6 text-sm text-muted-foreground">{t("cost.empty")}</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table compact>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">{t("cost.incurredAt")}</TableHead>
                  <TableHead className="w-32">{t("cost.category")}</TableHead>
                  <TableHead className="text-right w-32">{t("cost.amount")}</TableHead>
                  <TableHead>{t("cost.description")}</TableHead>
                  <TableHead className="w-40 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.incurred_at}</TableCell>
                    <TableCell>{findCatName(e.category_id)}</TableCell>
                    <TableCell className="text-right">{formatCNY(e.amount_cents)}</TableCell>
                    <TableCell className="text-muted-foreground">{e.description ?? ""}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEditing(e)}>{t("cost.edit")}</Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2"
                        onClick={async () => {
                          if (!(await confirmDialog(t("cost.deleteConfirm"), { title: t("common.delete"), okLabel: t("common.delete") }))) return;
                          try { await remove(e.id, projectId); }
                          catch (err: unknown) { toast.error(t("common.error", { msg: String(err) })); }
                        }}
                      >
                        {t("cost.delete")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <FormDialogContent>
          <DialogHeader><DialogTitle>{t("cost.edit")}</DialogTitle></DialogHeader>
          {editing && (
            <CostForm
              cats={cats}
              initial={editing}
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                try {
                  await update(editing.id, input, projectId);
                  setEditing(null);
                } catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
            />
          )}
        </FormDialogContent>
      </Dialog>
    </div>
  );
}

function CostForm({
  cats,
  initial,
  onSubmit,
  onCancel,
}: {
  cats: { id: number; name: string }[];
  initial?: CostEntry;
  onSubmit: (input: CostEntryInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { markDirty } = useFormDialog();
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? cats[0]?.id ?? 0);
  const [date, setDate] = useState(initial?.incurred_at ?? new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState(initial?.amount_cents ?? 0);
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!categoryId) return toast.error(t("cost.categoryRequired"));
    if (!date) return toast.error(t("cost.incurredAtRequired"));
    if (amount < 0) return toast.error(t("cost.amountInvalid"));
    setBusy(true);
    try {
      await onSubmit({
        category_id: categoryId,
        incurred_at: date,
        amount_cents: amount,
        description: desc.trim() || null,
        notes: notes.trim() || null,
      });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>{t("cost.category")}</Label>
          <Select value={String(categoryId)} onValueChange={(v) => { markDirty(); setCategoryId(Number(v)); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {cats.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>{t("cost.incurredAt")}</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1">
        <Label>{t("cost.amount")}</Label>
        <MoneyInput value={amount} onChange={setAmount} />
      </div>
      <div className="space-y-1">
        <Label>{t("cost.description")}</Label>
        <Input value={desc} onChange={(e) => setDesc(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label>{t("cost.notes")}</Label>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button onClick={submit} disabled={busy}>{t("cost.save")}</Button>
      </DialogFooter>
    </div>
  );
}

const PAYMENT_STATUS_CLASS: Record<PaymentStatus, string> = {
  unreceived: "bg-muted text-muted-foreground",
  partial: "bg-warning/15 text-warning",
  received: "bg-positive/15 text-positive",
  settled: "bg-muted text-muted-foreground",
};

// Receipt dialog target: either a new receipt on a node, or an existing receipt being edited.
type ReceiptTarget =
  | { kind: "add"; payment: ContractPayment }
  | { kind: "edit"; receipt: PaymentReceipt };

function PaymentsPanel({ projectId }: { projectId: number }) {
  const { t } = useTranslation();
  const { byProject, loadFor, create, update, softDelete } = usePaymentsStore();
  const list = byProject[projectId] ?? [];
  const [openNew, setOpenNew] = useState(false);
  const [editing, setEditing] = useState<ContractPayment | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<ReceiptTarget | null>(null);

  useEffect(() => { loadFor(projectId); }, [projectId, loadFor]);

  const expectedTotal = list.reduce((s, p) => s + p.expected_amount_cents, 0);
  const actualTotal = list.reduce((s, p) => s + (p.actual_amount_cents ?? 0), 0);
  const rate = expectedTotal === 0 ? 0 : actualTotal / expectedTotal;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Card><CardHeader><CardTitle className="text-sm">{t("payment.expectedLabel")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCNY(expectedTotal)}</CardContent></Card>
        <Card><CardHeader><CardTitle className="text-sm">{t("payment.actualLabel")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCNY(actualTotal)}</CardContent></Card>
        <Card><CardHeader><CardTitle className="text-sm">{t("payment.collectionRate")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{(rate * 100).toFixed(2)}%</CardContent></Card>
      </div>

      <div className="flex justify-end">
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild><Button>{t("payment.create")}</Button></DialogTrigger>
          <FormDialogContent>
            <DialogHeader><DialogTitle>{t("payment.create")}</DialogTitle></DialogHeader>
            <PaymentForm
              onCancel={() => setOpenNew(false)}
              onSubmit={async (input) => {
                try { await create(projectId, input); setOpenNew(false); }
                catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
            />
          </FormDialogContent>
        </Dialog>
      </div>

      {list.length === 0 ? (
        <Card><CardContent className="p-6 text-sm text-muted-foreground">{t("payment.empty")}</CardContent></Card>
      ) : (
        <Card><CardContent className="p-0">
          <Table compact>
            <TableHeader>
              <TableRow>
                <TableHead>{t("payment.name")}</TableHead>
                <TableHead className="w-28">{t("payment.expectedDate")}</TableHead>
                <TableHead className="text-right w-32">{t("payment.expectedAmount")}</TableHead>
                <TableHead className="w-28">{t("payment.actualReceivedAt")}</TableHead>
                <TableHead className="text-right w-32">{t("payment.receivedAmount")}</TableHead>
                <TableHead className="text-right w-32">{t("payment.outstanding")}</TableHead>
                <TableHead className="w-72 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((p) => (
                <PaymentRows
                  key={p.id}
                  payment={p}
                  projectId={projectId}
                  onEdit={() => setEditing(p)}
                  onAddReceipt={() => setReceiptTarget({ kind: "add", payment: p })}
                  onEditReceipt={(receipt) => setReceiptTarget({ kind: "edit", receipt })}
                  onDelete={async () => {
                    if (!(await confirmDialog("确认删除该收款节点？", { title: t("common.delete"), okLabel: t("common.delete") }))) return;
                    try { await softDelete(p.id, projectId); }
                    catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
                  }}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <FormDialogContent>
          <DialogHeader><DialogTitle>{t("payment.edit")}</DialogTitle></DialogHeader>
          {editing && (
            <PaymentForm
              initial={editing}
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                try { await update(editing.id, input, projectId); setEditing(null); }
                catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
              }}
            />
          )}
        </FormDialogContent>
      </Dialog>

      <ReceiptDialog target={receiptTarget} projectId={projectId} onClose={() => setReceiptTarget(null)} />
    </div>
  );
}

function PaymentRows({ payment: p, projectId, onEdit, onAddReceipt, onEditReceipt, onDelete }: {
  payment: ContractPayment;
  projectId: number;
  onEdit: () => void;
  onAddReceipt: () => void;
  onEditReceipt: (receipt: PaymentReceipt) => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const { settle, unsettle, deleteReceipt } = usePaymentsStore();
  const collectable = p.status === "unreceived" || p.status === "partial";

  const run = async (action: () => Promise<void>) => {
    try { await action(); }
    catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
  };

  const onSettle = async () => {
    const msg = t("payment.settleConfirm", { amount: formatCNY(p.outstanding_cents) });
    if (!(await confirmDialog(msg, { title: t("payment.settle"), okLabel: t("payment.settle") }))) return;
    await run(() => settle(p.id, projectId));
  };

  const onDeleteReceipt = async (receipt: PaymentReceipt) => {
    const msg = t("payment.deleteReceiptConfirm", { date: receipt.received_at, amount: formatCNY(receipt.amount_cents) });
    if (!(await confirmDialog(msg, { title: t("common.delete"), okLabel: t("common.delete") }))) return;
    await run(() => deleteReceipt(receipt.id, projectId));
  };

  return (
    <>
      <TableRow>
        <TableCell>
          <div className="flex items-center gap-2">
            <span className="truncate">{p.name}</span>
            <StatusPill className={PAYMENT_STATUS_CLASS[p.status]}>{t(`payment.statusLabels.${p.status}`)}</StatusPill>
          </div>
        </TableCell>
        <TableCell>{p.expected_date ?? "—"}</TableCell>
        <TableCell className="text-right">{formatCNY(p.expected_amount_cents)}</TableCell>
        {/* Latest receipt date; each receipt's own date is listed in the rows below. */}
        <TableCell>{p.actual_received_at ?? "—"}</TableCell>
        <TableCell className="text-right">
          {p.actual_amount_cents != null ? formatCNY(p.actual_amount_cents) : "—"}
        </TableCell>
        <TableCell className="text-right">{p.outstanding_cents > 0 ? formatCNY(p.outstanding_cents) : "—"}</TableCell>
        <TableCell className="text-right">
          {collectable && (
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={onAddReceipt}>{t("payment.addReceipt")}</Button>
          )}
          {p.status === "partial" && (
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={onSettle}>{t("payment.settle")}</Button>
          )}
          {p.status === "settled" && (
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => run(() => unsettle(p.id, projectId))}>
              {t("payment.unsettle")}
            </Button>
          )}
          <Button size="sm" variant="ghost" className="h-7 px-2" onClick={onEdit}>{t("payment.edit")}</Button>
          <Button size="sm" variant="ghost" className="h-7 px-2" onClick={onDelete}>{t("payment.delete")}</Button>
        </TableCell>
      </TableRow>
      {p.receipts.map((r) => (
        <TableRow key={`receipt-${r.id}`} className="text-muted-foreground">
          <TableCell className="pl-8 text-xs">
            {t("payment.receiptLabel")}{r.notes ? ` · ${r.notes}` : ""}
          </TableCell>
          <TableCell />
          <TableCell />
          <TableCell className="text-xs tabular-nums">{r.received_at}</TableCell>
          <TableCell className="text-right text-xs tabular-nums">{formatCNY(r.amount_cents)}</TableCell>
          <TableCell />
          <TableCell className="text-right">
            <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => onEditReceipt(r)}>{t("payment.edit")}</Button>
            <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => onDeleteReceipt(r)}>{t("payment.delete")}</Button>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function ReceiptDialog({ target, projectId, onClose }: {
  target: ReceiptTarget | null;
  projectId: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { addReceipt, updateReceipt } = usePaymentsStore();
  const title = target?.kind === "edit" ? t("payment.editReceipt") : t("payment.addReceipt");

  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <FormDialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        {target && (
          <ReceiptForm
            initial={target.kind === "edit"
              ? { amount_cents: target.receipt.amount_cents, received_at: target.receipt.received_at, notes: target.receipt.notes }
              // Most receipts settle the remaining balance, so prefill it.
              : { amount_cents: target.payment.outstanding_cents, received_at: todayIso(), notes: null }}
            onCancel={onClose}
            onSubmit={async (input) => {
              try {
                if (target.kind === "edit") await updateReceipt(target.receipt.id, input, projectId);
                else await addReceipt(target.payment.id, input, projectId);
                onClose();
              } catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
            }}
          />
        )}
      </FormDialogContent>
    </Dialog>
  );
}

function PaymentForm({ initial, onSubmit, onCancel }: {
  initial?: ContractPayment;
  onSubmit: (input: PaymentInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial?.name ?? "");
  const [expected, setExpected] = useState(initial?.expected_amount_cents ?? 0);
  const [expectedDate, setExpectedDate] = useState(initial?.expected_date ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return toast.error(t("payment.nameRequired"));
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        expected_amount_cents: expected,
        expected_date: expectedDate || null,
        notes: notes.trim() || null,
      });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1"><Label>{t("payment.name")}</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1"><Label>{t("payment.expectedAmount")}</Label>
          <MoneyInput value={expected} onChange={setExpected} /></div>
        <div className="space-y-1"><Label>{t("payment.expectedDate")}</Label>
          <Input type="date" value={expectedDate ?? ""} onChange={(e) => setExpectedDate(e.target.value)} /></div>
      </div>
      <div className="space-y-1"><Label>{t("payment.notes")}</Label>
        <Textarea value={notes ?? ""} onChange={(e) => setNotes(e.target.value)} /></div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button onClick={submit} disabled={busy}>{t("payment.save")}</Button>
      </DialogFooter>
    </div>
  );
}

function ReceiptForm({ initial, onSubmit, onCancel }: {
  initial: ReceiptInput;
  onSubmit: (input: ReceiptInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState(initial.amount_cents);
  const [date, setDate] = useState(initial.received_at);
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (amount <= 0) return toast.error(t("payment.receiptAmountRequired"));
    if (!date) return toast.error(t("payment.receiptDateRequired"));
    setBusy(true);
    try { await onSubmit({ amount_cents: amount, received_at: date, notes: notes.trim() || null }); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1"><Label>{t("payment.actualAmount")}</Label>
          <MoneyInput value={amount} onChange={setAmount} /></div>
        <div className="space-y-1"><Label>{t("payment.actualReceivedAt")}</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      <div className="space-y-1"><Label>{t("payment.notes")}</Label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button onClick={submit} disabled={busy}>{t("payment.save")}</Button>
      </DialogFooter>
    </div>
  );
}
