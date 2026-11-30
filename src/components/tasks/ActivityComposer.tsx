import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { isSubmitShortcut, SUBMIT_SHORTCUT } from "@/lib/keys";
import { todayIso } from "@/lib/time";
import type { Member, TimeLogInput } from "@/types";
import { NoteComposer } from "./NoteComposer";

const QUICK_HOURS = [1, 2, 4, 8];

function QuickTimeLog({ taskId, members, defaultMemberId, onSubmit }: {
  taskId: number;
  members: Member[];
  defaultMemberId: number | null;
  onSubmit: (input: TimeLogInput) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [pickedMemberId, setMemberId] = useState(0);
  // Members may arrive after mount; fall back to the assignee, then the first
  // active member, until the user picks someone explicitly.
  const memberId = members.some((m) => m.id === pickedMemberId)
    ? pickedMemberId
    : members.find((m) => m.id === defaultMemberId)?.id ?? members[0]?.id ?? 0;
  const [date, setDate] = useState(todayIso());
  const [hours, setHours] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const n = Number(hours);
    if (!memberId) return toast.error(t("timelog.memberRequired"));
    if (!date) return toast.error(t("timelog.dateRequired"));
    if (!hours.trim() || !Number.isFinite(n) || n < 0 || n > 24) return toast.error(t("timelog.hoursRequired"));
    setBusy(true);
    try {
      await onSubmit({ task_id: taskId, member_id: memberId, work_date: date, hours: n, notes: notes.trim() || null });
      setHours("");
      setNotes("");
    } catch (e: unknown) {
      toast.error(t("common.error", { msg: String(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5" onKeyDown={(e) => { if (isSubmitShortcut(e)) { e.preventDefault(); void submit(); } }}>
      <div className="flex flex-wrap items-end gap-2.5">
        <label className="flex min-w-[120px] flex-1 flex-col gap-1 text-xs text-muted-foreground">
          {t("timelog.member")}
          <Select value={String(memberId)} onValueChange={(v) => setMemberId(Number(v))}>
            <SelectTrigger><SelectValue placeholder={t("timelog.memberRequired")} /></SelectTrigger>
            <SelectContent>
              {members.map((m) => <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
        <label className="flex min-w-[140px] flex-1 flex-col gap-1 text-xs text-muted-foreground">
          {t("timelog.workDate")}
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="tabular-nums" />
        </label>
        <label className="flex w-24 flex-col gap-1 text-xs text-muted-foreground">
          {t("timelog.hours")}
          <Input
            type="number" inputMode="decimal" min="0" max="24" step="0.25"
            value={hours} placeholder="0" onChange={(e) => setHours(e.target.value)} className="tabular-nums"
          />
        </label>
        <div className="flex gap-1 pb-0.5">
          {QUICK_HOURS.map((h) => (
            <Button key={h} type="button" size="sm" variant="outline" className="tabular-nums" onClick={() => setHours(String(h))}>
              {h}h
            </Button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2.5">
        <Input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t("timelog.notesPlaceholder")}
          aria-label={t("timelog.notes")}
          className="flex-1"
        />
        <Button onClick={submit} disabled={busy}>
          {t("timelog.record")}
          <kbd className="font-sans text-[11px] opacity-70">{SUBMIT_SHORTCUT}</kbd>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("timelog.snapshotHint")}</p>
    </div>
  );
}

type Mode = "log" | "note";

// One composer above the timeline for the two things people append most:
// time logs and notes. Logging hours is the default because it feeds cost.
export function ActivityComposer({ taskId, members, defaultMemberId, onLog, onNote }: {
  taskId: number;
  members: Member[];
  defaultMemberId: number | null;
  onLog: (input: TimeLogInput) => Promise<void>;
  onNote: (body: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>("log");
  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => setMode(value)}
      className={cn(
        "h-7 rounded-md border border-transparent px-2.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground",
        mode === value && "border-border bg-background font-semibold text-foreground",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-2.5 rounded-lg border bg-canvas p-3">
      <div role="tablist" className="inline-flex gap-0.5 rounded-lg bg-muted p-[3px]">
        {tab("log", t("timelog.add"))}
        {tab("note", t("timeline.addNote"))}
      </div>
      {mode === "log"
        ? <QuickTimeLog taskId={taskId} members={members} defaultMemberId={defaultMemberId} onSubmit={onLog} />
        : <NoteComposer onSubmit={onNote} />}
    </div>
  );
}
