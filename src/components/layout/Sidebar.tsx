import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import {
  LayoutDashboard, FolderKanban, Users, Trash2, Settings, Contact, Search, Lock,
  Sun, Moon, Monitor, type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useSearchStore } from "@/stores/search";
import { CompanySwitcher } from "./CompanySwitcher";

type NavKey = "nav.dashboard" | "nav.projects" | "nav.clients" | "nav.members" | "nav.trash" | "nav.settings";
type NavEntry = { to: string; icon: LucideIcon; key: NavKey };

const WORKSPACE_ITEMS: NavEntry[] = [
  { to: "/dashboard", icon: LayoutDashboard, key: "nav.dashboard" },
  { to: "/projects", icon: FolderKanban, key: "nav.projects" },
];
const RECORD_ITEMS: NavEntry[] = [
  { to: "/clients", icon: Contact, key: "nav.clients" },
  { to: "/members", icon: Users, key: "nav.members" },
];
const FOOTER_ITEMS: NavEntry[] = [
  { to: "/trash", icon: Trash2, key: "nav.trash" },
  { to: "/settings", icon: Settings, key: "nav.settings" },
];

// The keycap is a key name, not prose, so it stays out of i18n — same as the
// ↑↓ / Esc hints inside the palette.
const SHORTCUT = navigator.userAgent.includes("Mac") ? "⌘K" : "Ctrl K";

const ITEM_CLASS =
  "flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[13.5px] text-muted-foreground transition-colors hover:bg-hover hover:text-foreground";

function NavItem({ item }: { item: NavEntry }) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn(ITEM_CLASS, isActive && "bg-background font-semibold text-foreground shadow-[0_0_0_1px_hsl(var(--border))] hover:bg-background")
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className={cn("h-4 w-4", isActive && "text-primary-text")} />
          <span>{t(item.key)}</span>
        </>
      )}
    </NavLink>
  );
}

const THEME_ICON = { light: Sun, dark: Moon, system: Monitor } as const;

function ThemeMenu() {
  const { t } = useTranslation();
  const { theme = "system", setTheme } = useTheme();
  const Icon = THEME_ICON[theme as keyof typeof THEME_ICON] ?? Monitor;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn(ITEM_CLASS, "w-auto")} aria-label={t("theme.label")}>
          <Icon className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top">
        {(["light", "dark", "system"] as const).map((value) => {
          const ItemIcon = THEME_ICON[value];
          return (
            <DropdownMenuItem key={value} onClick={() => setTheme(value)} className="gap-2">
              <ItemIcon className="h-4 w-4" />
              <span className={theme === value ? "font-medium" : undefined}>{t(`theme.${value}`)}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const lock = useAuthStore((s) => s.lock);
  const setSearchOpen = useSearchStore((s) => s.setOpen);

  return (
    <aside className="flex w-60 shrink-0 flex-col gap-3.5 border-r bg-sidebar px-2.5 py-3">
      <CompanySwitcher />

      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="flex h-8 w-full items-center gap-2 rounded-md border bg-background px-2.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="flex-1 truncate text-left">{t("search.placeholder")}</span>
        <kbd className="rounded border px-1.5 font-sans text-[11px] leading-[18px]">{SHORTCUT}</kbd>
      </button>

      <nav aria-label={t("nav.main")} className="flex flex-col gap-0.5">
        <div className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">{t("nav.groupWorkspace")}</div>
        {WORKSPACE_ITEMS.map((it) => <NavItem key={it.to} item={it} />)}
        <div className="px-2.5 pb-1 pt-3.5 text-xs font-medium text-muted-foreground">{t("nav.groupRecords")}</div>
        {RECORD_ITEMS.map((it) => <NavItem key={it.to} item={it} />)}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5 border-t pt-2.5">
        {FOOTER_ITEMS.map((it) => <NavItem key={it.to} item={it} />)}
        <div className="flex gap-1">
          <button type="button" onClick={lock} className={ITEM_CLASS}>
            <Lock className="h-4 w-4" />
            <span>{t("nav.lock")}</span>
          </button>
          <ThemeMenu />
        </div>
      </div>
    </aside>
  );
}
