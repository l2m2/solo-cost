import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { FormDialogContent, useFormDialog } from "@/components/ui/form-dialog";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProjectsTable } from "@/components/projects/ProjectsTable";
import { listProjectStats } from "@/lib/ipc";
import { formatCNY } from "@/lib/money";
import { cn } from "@/lib/utils";
import { STATUS_OPTIONS, statusLabel } from "@/lib/status";
import { useCompanyStore } from "@/stores/company";
import { useProjectsStore } from "@/stores/projects";
import { useClientsStore } from "@/stores/clients";
import type { Client, Project, ProjectInput, ProjectListStats } from "@/types";

function FilterChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md border border-transparent px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-hover hover:text-foreground",
        selected && "border-border bg-background font-semibold text-foreground hover:bg-background",
      )}
    >
      {children}
    </button>
  );
}

export default function ProjectsListPage() {
  const [filters, setFilters] = useSearchParams();
  const showAll = filters.get("scope") === "all";
  const statusFilter = filters.get("status") ?? "__all";
  const { t } = useTranslation();
  const currentId = useCompanyStore((s) => s.currentId);
  const { list, loadedForCompany, loadFor, create, update, setStatus, softDelete } =
    useProjectsStore();
  const {
    loadedForCompany: clientsLoadedFor,
    loadFor: loadClients,
  } = useClientsStore();
  const [openNew, setOpenNew] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleteInput, setDeleteInput] = useState("");

  useEffect(() => {
    if (currentId != null && loadedForCompany !== currentId) {
      loadFor(currentId, null);
    }
  }, [currentId, loadedForCompany, loadFor]);
  useEffect(() => {
    if (currentId != null && clientsLoadedFor !== currentId) {
      loadClients(currentId);
    }
  }, [currentId, clientsLoadedFor, loadClients]);

  const [query, setQuery] = useState("");
  const [stats, setStats] = useState<Map<number, ProjectListStats>>(new Map());

  // Stats are derived from payments/costs/time logs, so refetch whenever the
  // project list itself changes (create, edit, status change, delete).
  useEffect(() => {
    if (currentId == null) return;
    let active = true;
    listProjectStats(currentId)
      .then((rows) => { if (active) setStats(new Map(rows.map((r) => [r.project_id, r]))); })
      .catch((e: unknown) => { if (active) toast.error(t("common.error", { msg: String(e) })); });
    return () => { active = false; };
  }, [currentId, list, t]);

  if (currentId == null) {
    return <div className="text-sm text-muted-foreground">请先选择公司</div>;
  }

  const keyword = query.trim().toLowerCase();
  const inScope = list.filter((project) => {
    if (project.company_id !== currentId) return false;
    if (!showAll && (project.is_archived || project.status === "cancelled")) return false;
    if (!keyword) return true;
    return project.name.toLowerCase().includes(keyword)
      || (project.client_name ?? "").toLowerCase().includes(keyword);
  });
  const matchesStatus = (project: Project, value: string) => {
    if (value === "archived") return project.is_archived;
    return value === "__all" || project.status === value;
  };
  const visible = inScope.filter((project) => matchesStatus(project, statusFilter));
  const statusChips = [
    ...STATUS_OPTIONS.filter((o) => showAll || o.value !== "cancelled"),
    ...(showAll ? [{ value: "archived", label: statusLabel("archived") }] : []),
  ];
  const setStatusFilter = (value: string) => {
    const next = new URLSearchParams(filters);
    if (value === "__all") next.delete("status");
    else next.set("status", value);
    setFilters(next, { replace: true });
  };

  const contractTotal = visible.reduce((sum, p) => sum + p.contract_amount_cents, 0);
  const outstandingTotal = visible.reduce((sum, p) => {
    const st = stats.get(p.id);
    return sum + (st ? Math.max(0, st.expected_payment_cents - st.actual_payment_cents) : 0);
  }, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("project.title")}
        description={t("project.summary", {
          count: visible.length,
          contract: formatCNY(contractTotal),
          outstanding: formatCNY(outstandingTotal),
        })}
        actions={
          <Dialog open={openNew} onOpenChange={setOpenNew}>
            <DialogTrigger asChild><Button><Plus />{t("project.create")}</Button></DialogTrigger>
            <FormDialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>{t("project.create")}</DialogTitle></DialogHeader>
              <ProjectForm
                onCancel={() => setOpenNew(false)}
                onSubmit={async (input) => {
                  try {
                    await create(currentId, input);
                    setOpenNew(false);
                  } catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
                }}
              />
            </FormDialogContent>
          </Dialog>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex gap-0.5 rounded-lg bg-muted p-[3px]" role="group" aria-label={t("project.scope")}>
          {(["current", "all"] as const).map((scope) => {
            const selected = (scope === "all") === showAll;
            return (
              <FilterChip key={scope} selected={selected}
                onClick={() => setFilters(scope === "all" ? { scope } : {}, { replace: true })}>
                {t(scope === "all" ? "project.allProjects" : "project.currentProjects")}
              </FilterChip>
            );
          })}
        </div>
        <div className="h-5 w-px bg-border" />
        <div className="flex flex-wrap gap-0.5" role="group" aria-label={t("project.filterByStatus")}>
          <FilterChip selected={statusFilter === "__all"} onClick={() => setStatusFilter("__all")}>
            {t("project.allStatuses")} <span className="text-xs font-normal tabular-nums text-muted-foreground">{inScope.length}</span>
          </FilterChip>
          {statusChips.map((o) => {
            const count = inScope.filter((p) => matchesStatus(p, o.value)).length;
            if (count === 0 && statusFilter !== o.value) return null;
            return (
              <FilterChip key={o.value} selected={statusFilter === o.value} onClick={() => setStatusFilter(o.value)}>
                {o.label} <span className="text-xs font-normal tabular-nums text-muted-foreground">{count}</span>
              </FilterChip>
            );
          })}
        </div>
        <label className="ml-auto flex h-8 min-w-[220px] items-center gap-2 rounded-md border bg-background px-2.5 text-muted-foreground focus-within:border-primary">
          <Search className="h-3.5 w-3.5" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("project.searchPlaceholder")}
            aria-label={t("project.searchPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">{t("project.empty")}</div>
      ) : (
        <ProjectsTable
          projects={visible}
          stats={stats}
          actions={{
            onEdit: setEditing,
            onArchive: async (p) => {
              try { await setStatus(p.id, "archive"); }
              catch (e) { toast.error(t("common.error", { msg: String(e) })); }
            },
            onDelete: (p) => { setDeleteTarget(p); setDeleteInput(""); },
          }}
        />
      )}
      <p className="text-xs text-muted-foreground">{t("project.listHint")}</p>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) { setDeleteTarget(null); setDeleteInput(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{t("project.delete")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t("project.deleteConfirm", { name: deleteTarget?.name ?? "" })}
            </p>
            <div className="space-y-1">
              <Label>{t("project.typeToConfirm")}</Label>
              <Input
                value={deleteInput}
                onChange={(e) => setDeleteInput(e.target.value)}
                placeholder={deleteTarget?.name}
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeleteTarget(null); setDeleteInput(""); }}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={deleteInput !== deleteTarget?.name}
              onClick={async () => {
                if (!deleteTarget) return;
                try { await softDelete(deleteTarget.id); }
                catch (e: unknown) { toast.error(t("common.error", { msg: String(e) })); }
                setDeleteTarget(null);
                setDeleteInput("");
              }}
            >{t("project.delete")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <FormDialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{t("project.edit")}</DialogTitle></DialogHeader>
          {editing && (
            <ProjectForm
              initial={editing}
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                try {
                  await update(editing.id, input);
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

function ProjectForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: Project;
  onSubmit: (input: ProjectInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { markDirty } = useFormDialog();
  const currentId = useCompanyStore((s) => s.currentId);
  const { list: clients, create: createClient } = useClientsStore();
  const [name, setName] = useState(initial?.name ?? "");
  const [clientId, setClientId] = useState<string>(
    initial?.client_id != null ? String(initial.client_id) : ""
  );
  const [quickCreate, setQuickCreate] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [status, setStatus] = useState(initial?.status ?? "pending");
  const [amount, setAmount] = useState(initial?.contract_amount_cents ?? 0);
  const [inclusive, setInclusive] = useState(initial?.contract_amount_is_tax_inclusive ?? true);
  const [taxRate, setTaxRate] = useState(String(initial?.tax_rate ?? 0.06));
  const [startDate, setStartDate] = useState(initial?.start_date ?? "");
  const [endDate, setEndDate] = useState(initial?.end_date ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [commissionMode, setCommissionMode] = useState(initial?.commission_mode ?? "none");
  const [commissionRate, setCommissionRate] = useState(
    initial?.commission_rate != null ? String(initial.commission_rate) : ""
  );
  const [commissionAmount, setCommissionAmount] = useState(initial?.commission_amount_cents ?? 0);
  const [commissionSettled, setCommissionSettled] = useState(initial?.commission_settled ?? false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return toast.error(t("project.nameRequired"));
    if (!clientId) return toast.error(t("project.clientRequired"));
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        client_id: Number(clientId),
        status: initial ? undefined : status,
        contract_amount_cents: amount,
        contract_amount_is_tax_inclusive: inclusive,
        tax_rate: Number(taxRate),
        start_date: startDate || null,
        end_date: endDate || null,
        notes: notes.trim() || null,
        commission_mode: commissionMode,
        commission_rate:
          commissionMode === "rate"
            ? (commissionRate === "" ? 0 : Number(commissionRate))
            : null,
        commission_amount_cents:
          commissionMode === "fixed" ? commissionAmount : null,
        commission_settled:
          commissionMode === "fixed" ? commissionSettled : false,
      });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label>{t("project.name")}</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>{t("project.client")}</Label>
          <div className="flex gap-2">
            <Select value={clientId} onValueChange={(v) => { markDirty(); setClientId(v); }}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder={t("project.selectClient")} />
              </SelectTrigger>
              <SelectContent>
                {clients.map((c: Client) => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => { setQuickName(""); setQuickCreate(true); }}
            >{t("client.create")}</Button>
          </div>
        </div>
        <div className="space-y-1">
          <Label>状态</Label>
          {initial ? <p className="text-sm">{statusLabel(status)}</p> : <Select value={status} onValueChange={(v) => { markDirty(); setStatus(v); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>}
        </div>
      </div>

      <Dialog open={quickCreate} onOpenChange={setQuickCreate}>
        <FormDialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{t("client.create")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>{t("client.name")}</Label>
              <Input
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                autoFocus
              />
            </div>
            <p className="text-xs text-muted-foreground">{t("client.quickCreateHint")}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuickCreate(false)}>{t("common.cancel")}</Button>
            <Button onClick={async () => {
              if (currentId == null) return;
              if (!quickName.trim()) return toast.error(t("client.nameRequired"));
              try {
                const c = await createClient(currentId, { name: quickName.trim() });
                markDirty();
                setClientId(String(c.id));
                setQuickCreate(false);
              } catch (e: unknown) {
                toast.error(t("common.error", { msg: String(e) }));
              }
            }}>{t("client.save")}</Button>
          </DialogFooter>
        </FormDialogContent>
      </Dialog>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>{t("project.contractAmount")}</Label>
          <MoneyInput value={amount} onChange={setAmount} />
        </div>
        <div className="space-y-1">
          <Label>{t("project.taxInclusive")}</Label>
          <Select value={inclusive ? "1" : "0"} onValueChange={(v) => { markDirty(); setInclusive(v === "1"); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1">含税</SelectItem>
              <SelectItem value="0">不含税</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label>{t("project.taxRate")}</Label>
          <Input type="number" step="0.01" min="0" max="0.99" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>{t("project.startDate")}</Label>
          <Input type="date" value={startDate ?? ""} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>{t("project.endDate")}</Label>
          <Input type="date" value={endDate ?? ""} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>
      <div className="space-y-2 rounded border p-3">
        <div className="text-sm font-medium">{t("project.commissionSection")}</div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>{t("project.commissionMode")}</Label>
            <Select value={commissionMode} onValueChange={(v) => { markDirty(); setCommissionMode(v); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("commissionMode.none")}</SelectItem>
                <SelectItem value="rate">{t("commissionMode.rate")}</SelectItem>
                <SelectItem value="fixed">{t("commissionMode.fixed")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {commissionMode === "rate" && (
            <div className="space-y-1">
              <Label>{t("project.commissionRate")}</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max="1"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                placeholder="0.05"
              />
            </div>
          )}
          {commissionMode === "fixed" && (
            <div className="space-y-1">
              <Label>{t("project.commissionAmount")}</Label>
              <MoneyInput value={commissionAmount} onChange={setCommissionAmount} />
            </div>
          )}
        </div>
        {commissionMode === "fixed" && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={commissionSettled}
              onCheckedChange={(v) => { markDirty(); setCommissionSettled(!!v); }}
            />
            {t("project.commissionSettled")}
          </label>
        )}
      </div>
      <div className="space-y-1">
        <Label>{t("project.notes")}</Label>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button onClick={submit} disabled={busy}>{t("project.save")}</Button>
      </DialogFooter>
    </div>
  );
}
