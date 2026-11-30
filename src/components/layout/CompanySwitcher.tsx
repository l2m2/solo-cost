import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronsUpDown } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCompanyStore } from "@/stores/company";

export function CompanySwitcher() {
  const { t } = useTranslation();
  const { list, currentId, loaded, loadAll, setCurrent } = useCompanyStore();
  useEffect(() => { if (!loaded) loadAll(); }, [loaded, loadAll]);

  const current = list.find((c) => c.id === currentId);

  if (!loaded) return null;
  if (list.length === 0) {
    return <span className="px-2 text-sm text-muted-foreground">{t("company.none")}</span>;
  }

  const name = current?.name ?? t("company.choose");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-hover"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-[13px] font-bold text-primary-foreground">
            {name.slice(0, 1)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-semibold leading-tight">{name}</span>
            <span className="truncate text-xs leading-tight text-muted-foreground">
              {t("app.name")} · {t("company.switcherHint")}
            </span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        {list.map((c) => (
          <DropdownMenuItem key={c.id} onClick={() => setCurrent(c.id)} className="gap-2">
            <Check className={c.id === currentId ? "h-4 w-4" : "h-4 w-4 opacity-0"} />
            <span className={c.id === currentId ? "font-medium" : undefined}>{c.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
