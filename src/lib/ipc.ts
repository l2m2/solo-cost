import { invoke } from "@tauri-apps/api/core";

import type { Project, ProjectListStats, ProjectStatusEvent } from "@/types";

export async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  return invoke<T>(cmd, args);
}

export function purgeExpiredTrash(): Promise<number> {
  return call("purge_expired_trash");
}

export function listProjectStatusEvents(id: number): Promise<ProjectStatusEvent[]> {
  return call("list_project_status_events", { id });
}

export function changeProjectStatus(id: number, status: string, target?: string, reason?: string): Promise<Project> {
  return call("set_project_status", { id, status, target, reason });
}

export function listProjectStats(companyId: number): Promise<ProjectListStats[]> {
  return call("list_project_stats", { companyId });
}
