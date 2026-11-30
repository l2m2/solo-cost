import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { save, open } from "@tauri-apps/plugin-dialog";
import { confirmDialog } from "@/lib/confirm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBackupStore } from "@/stores/backup";
import { useAuthStore } from "@/stores/auth";
import { useCompanyStore } from "@/stores/company";
import { call } from "@/lib/ipc";
import { todayIso } from "@/lib/time";
import CompaniesPage from "@/routes/companies";
import CategoriesPage from "@/routes/categories";

function RestoreDialog({ open: isOpen, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { list, loadList, restoreFromBackup } = useBackupStore();
  const [selected, setSelected] = useState<string>("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadList();
      setSelected("");
      setPassword("");
    }
  }, [isOpen, loadList]);

  const chooseFile = async () => {
    const picked = await open({
      multiple: false,
      filters: [{ name: "SQLite db", extensions: ["db"] }],
    });
    if (typeof picked === "string") setSelected(picked);
  };

  const restore = async () => {
    if (!selected) return toast.error(t("settings.backup.chooseFile"));
    if (!password) return toast.error(t("login.password"));
    if (!(await confirmDialog(t("settings.backup.restoreConfirm")))) return;
    setBusy(true);
    try {
      await restoreFromBackup(selected, password);
      toast.success(t("settings.backup.restoreSuccess"));
      // Reset to "locked" so login page renders and pulls fresh stores.
      useAuthStore.setState({ status: "locked" });
      navigate("/login", { replace: true });
    } catch (e: unknown) {
      toast.error(t("common.error", { msg: String(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("settings.backup.restore")}</DialogTitle>
        </DialogHeader>
        {list.length > 0 && (
          <div className="space-y-2 text-sm">
            <div className="text-muted-foreground">{t("settings.backup.availableBackups")}</div>
            {list.map((b) => (
              <div
                key={b.absolute_path}
                className="cursor-pointer hover:bg-accent p-2 rounded flex items-center justify-between"
                onClick={() => setSelected(b.absolute_path)}
              >
                <span className={selected === b.absolute_path ? "font-medium" : undefined}>
                  {b.created_at}
                </span>
                <span className="text-xs text-muted-foreground">
                  {(b.size_bytes / 1024).toFixed(0)} KB
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="space-y-2">
          <Label>{t("settings.backup.chooseFile")}{t("settings.backup.chooseFileOptional")}</Label>
          <div className="flex gap-2">
            <Input
              readOnly
              value={selected}
              placeholder="…/backups/auto_YYYYMMDD_HHmmss.db"
            />
            <Button variant="outline" onClick={chooseFile}>
              {t("settings.backup.browse")}
            </Button>
          </div>
        </div>
        <div className="space-y-2">
          <Label>{t("settings.backup.restorePasswordPrompt")}</Label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button onClick={restore} disabled={busy || !selected || !password}>
            {t("settings.backup.restore")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const { status, list, loadStatus, loadList, createNow, exportPlaintext } =
    useBackupStore();
  const [busy, setBusy] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [openRestore, setOpenRestore] = useState(false);
  const { list: companies, currentId, loadAll: loadCompanies } = useCompanyStore();
  const today = todayIso();
  const [reportCompanyId, setReportCompanyId] = useState("");
  const [reportStartDate, setReportStartDate] = useState(`${today.slice(0, 4)}-01-01`);
  const [reportEndDate, setReportEndDate] = useState(today);

  useEffect(() => {
    loadStatus();
    loadList();
    loadCompanies();
  }, [loadStatus, loadList, loadCompanies]);

  useEffect(() => {
    if (!reportCompanyId && currentId !== null) {
      setReportCompanyId(String(currentId));
    }
  }, [currentId, reportCompanyId]);

  const doCreate = async () => {
    setBusy(true);
    try {
      const info = await createNow();
      toast.success(t("settings.backup.success", { path: info.absolute_path }));
    } catch (e: unknown) {
      toast.error(t("common.error", { msg: String(e) }));
    } finally {
      setBusy(false);
    }
  };

  const doExport = async () => {
    if (!(await confirmDialog(t("settings.backup.exportWarning")))) return;
    const picked = await save({
      defaultPath: "solo-cost-plaintext.db",
      filters: [{ name: "SQLite db", extensions: ["db"] }],
    });
    if (!picked) return;
    setBusy(true);
    try {
      await exportPlaintext(picked);
      toast.success(t("settings.backup.success", { path: picked }));
    } catch (e: unknown) {
      toast.error(t("common.error", { msg: String(e) }));
    } finally {
      setBusy(false);
    }
  };

  const doExportChatGptReport = async () => {
    if (!reportCompanyId) return toast.error(t("settings.chatgptReport.companyRequired"));
    if (!reportStartDate || !reportEndDate) {
      return toast.error(t("settings.chatgptReport.dateRequired"));
    }
    if (reportEndDate < reportStartDate) {
      return toast.error(t("settings.chatgptReport.invalidRange"));
    }
    const company = companies.find((item) => item.id === Number(reportCompanyId));
    const safeCompanyName = (company?.name ?? "company").replace(/[\\/:*?"<>|]/g, "-");
    setReportBusy(true);
    try {
      const picked = await save({
        defaultPath: `Solo-Cost-${safeCompanyName}-${reportStartDate}-${reportEndDate}.md`,
        filters: [{ name: "Markdown", extensions: ["md"] }],
      });
      if (!picked) return;

      const result = await call<{ absolute_path: string }>("export_chatgpt_report", {
        input: {
          company_id: Number(reportCompanyId),
          start_date: reportStartDate,
          end_date: reportEndDate,
          dst_path: picked,
        },
      });
      toast.success(t("settings.chatgptReport.success", { path: result.absolute_path }));
    } catch (e: unknown) {
      toast.error(t("common.error", { msg: String(e) }));
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-semibold tracking-tight">{t("settings.title")}</h1>
      <Tabs defaultValue="backup">
        <TabsList>
          <TabsTrigger value="backup">{t("settings.backup.sectionTitle")}</TabsTrigger>
          <TabsTrigger value="companies">{t("nav.companies")}</TabsTrigger>
          <TabsTrigger value="categories">{t("nav.categories")}</TabsTrigger>
          <TabsTrigger value="chatgpt-report">{t("settings.chatgptReport.sectionTitle")}</TabsTrigger>
        </TabsList>
        <TabsContent value="backup" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("settings.backup.sectionTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-sm">
                {t("settings.backup.statusLabel")}：
                <span className="ml-2 font-medium">
                  {status?.last_backup_at ?? t("settings.backup.never")}
                </span>
              </div>
              <div className="text-sm text-muted-foreground">
                {t("settings.backup.count", { n: status?.auto_count ?? 0 })}
              </div>
              <div className="flex gap-2 pt-2">
                <Button onClick={doCreate} disabled={busy}>
                  {busy ? t("settings.backup.backingUp") : t("settings.backup.runNow")}
                </Button>
                <Button variant="outline" onClick={doExport} disabled={busy}>
                  {t("settings.backup.exportPlaintext")}
                </Button>
                <Button variant="outline" onClick={() => setOpenRestore(true)} disabled={busy}>
                  {t("settings.backup.restore")}
                </Button>
              </div>
            </CardContent>
          </Card>
          {list.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("settings.backup.backupHistory")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                {list.map((b) => (
                  <div
                    key={b.absolute_path}
                    className="flex items-center justify-between border-b py-2 last:border-b-0"
                  >
                    <div>
                      <div>{b.created_at}</div>
                      <div className="text-xs text-muted-foreground">{b.file_name}</div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {(b.size_bytes / 1024).toFixed(0)} KB
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>
        <TabsContent value="companies" className="mt-4">
          <CompaniesPage />
        </TabsContent>
        <TabsContent value="categories" className="mt-4">
          <CategoriesPage />
        </TabsContent>
        <TabsContent value="chatgpt-report" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("settings.chatgptReport.sectionTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 text-sm">
              <p className="text-muted-foreground">{t("settings.chatgptReport.description")}</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label>{t("settings.chatgptReport.company")}</Label>
                  <Select value={reportCompanyId} onValueChange={setReportCompanyId}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("settings.chatgptReport.chooseCompany")} />
                    </SelectTrigger>
                    <SelectContent>
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={String(company.id)}>
                          {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="report-start-date">{t("settings.chatgptReport.startDate")}</Label>
                  <Input
                    id="report-start-date"
                    type="date"
                    value={reportStartDate}
                    onChange={(event) => setReportStartDate(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="report-end-date">{t("settings.chatgptReport.endDate")}</Label>
                  <Input
                    id="report-end-date"
                    type="date"
                    value={reportEndDate}
                    onChange={(event) => setReportEndDate(event.target.value)}
                  />
                </div>
              </div>
              <div className="rounded-md border bg-muted/30 p-3 text-muted-foreground">
                {t("settings.chatgptReport.contents")}
              </div>
              <Button onClick={doExportChatGptReport} disabled={reportBusy || !reportCompanyId}>
                {reportBusy
                  ? t("settings.chatgptReport.exporting")
                  : t("settings.chatgptReport.export")}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <RestoreDialog open={openRestore} onClose={() => setOpenRestore(false)} />
    </div>
  );
}
