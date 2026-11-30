export const STATUS_VALUES = [
  "negotiating",
  "pending",
  "in_progress",
  "delivered",
  "settled",
  "cancelled",
] as const;

export type ProjectStatus = typeof STATUS_VALUES[number];

const LABELS: Record<ProjectStatus | "archived" | "unknown", string> = {
  negotiating: "商务洽谈",
  pending: "待启动",
  in_progress: "进行中",
  delivered: "已交付待结款",
  settled: "已结款",
  unknown: "旧归档项目",
  cancelled: "已取消",
  archived: "已归档",
};

const BADGE_CLASSES: Record<ProjectStatus | "archived" | "unknown", string> = {
  negotiating: "bg-muted text-muted-foreground",
  pending: "bg-muted text-muted-foreground",
  in_progress: "bg-primary-soft text-primary-text",
  delivered: "bg-warning/15 text-warning",
  settled: "bg-positive/15 text-positive",
  cancelled: "bg-muted text-muted-foreground line-through",
  unknown: "bg-muted text-muted-foreground opacity-75",
  archived: "bg-muted text-muted-foreground opacity-75",
};

export function statusLabel(s: string): string {
  return LABELS[s as ProjectStatus] ?? s;
}

export function statusBadgeClass(s: string): string {
  return BADGE_CLASSES[s as ProjectStatus] ?? "bg-muted text-muted-foreground";
}

export const STATUS_OPTIONS = STATUS_VALUES.map((v) => ({
  value: v,
  label: LABELS[v],
}));
