export interface Company {
  id: number;
  name: string;
  legal_name: string | null;
  tax_id: string | null;
  default_tax_rate: number;
  currency_code: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyInput {
  name: string;
  legal_name?: string | null;
  tax_id?: string | null;
  default_tax_rate?: number | null;
  currency_code?: string | null;
  notes?: string | null;
}

export interface CostCategory {
  id: number;
  company_id: number;
  name: string;
  is_system: boolean;
  sort_order: number;
}

export interface CostCategoryInput {
  name: string;
}

export interface Project {
  id: number;
  company_id: number;
  name: string;
  client_id: number | null;
  /** Read-only: populated via backend JOIN clients. */
  client_name: string | null;
  status: string;
  is_archived: boolean;
  cancelled_from: string | null;
  contract_amount_cents: number;
  contract_amount_is_tax_inclusive: boolean;
  tax_rate: number;
  start_date: string | null;
  end_date: string | null;
  actual_delivered_at: string | null;
  notes: string | null;
  commission_mode: string;
  commission_rate: number | null;
  commission_amount_cents: number | null;
  commission_settled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectStatusEvent {
  id: number;
  action: string;
  from_status: string | null;
  to_status: string;
  reason: string | null;
  created_at: string;
}

export interface ProjectInput {
  name: string;
  client_id?: number | null;
  status?: string | null;
  contract_amount_cents?: number | null;
  contract_amount_is_tax_inclusive?: boolean | null;
  tax_rate?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  actual_delivered_at?: string | null;
  notes?: string | null;
  commission_mode?: string | null;
  commission_rate?: number | null;
  commission_amount_cents?: number | null;
  commission_settled?: boolean | null;
}

export interface CostEntry {
  id: number;
  project_id: number;
  category_id: number;
  incurred_at: string;
  amount_cents: number;
  description: string | null;
  notes: string | null;
  created_at: string;
}

export interface CostEntryInput {
  category_id: number;
  incurred_at: string;
  amount_cents: number;
  description?: string | null;
  notes?: string | null;
}

export interface CategoryBreakdown {
  category_id: number;
  category_name: string;
  total_cents: number;
}

export interface ProjectCostSummary {
  total_cents: number;
  by_category: CategoryBreakdown[];
}

export interface TrashItem {
  id: number;
  entity_type: "project" | "cost_entry" | "task" | "contract_payment" | "time_log";
  name: string;
  deleted_at: string;
  project_id: number | null;
}

export interface Member {
  id: number;
  company_id: number;
  name: string;
  role: string | null;
  daily_cost_cents: number;
  effective_from: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: number;
  company_id: number;
  name: string;
  contact_name: string | null;
  contact_info: string | null;
  tax_id: string | null;
  legal_name: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientInput {
  name: string;
  contact_name?: string | null;
  contact_info?: string | null;
  tax_id?: string | null;
  legal_name?: string | null;
  notes?: string | null;
}

export interface MemberInput {
  name: string;
  role?: string | null;
  daily_cost_cents?: number | null;
  effective_from?: string | null;
  is_active?: boolean | null;
  notes?: string | null;
}

export interface PaymentReceipt {
  id: number;
  payment_id: number;
  amount_cents: number;
  received_at: string;
  notes: string | null;
}

export type PaymentStatus = "unreceived" | "partial" | "received" | "settled";

export interface ContractPayment {
  id: number;
  project_id: number;
  name: string;
  expected_amount_cents: number;
  expected_date: string | null;
  /** Sum of all receipts; null when nothing has been received. */
  actual_amount_cents: number | null;
  /** Date of the latest receipt. */
  actual_received_at: string | null;
  outstanding_cents: number;
  status: PaymentStatus;
  settled_at: string | null;
  sort_order: number;
  notes: string | null;
  receipts: PaymentReceipt[];
}

export interface PaymentInput {
  name: string;
  expected_amount_cents: number;
  expected_date?: string | null;
  notes?: string | null;
}

export interface ReceiptInput {
  amount_cents: number;
  received_at: string;
  notes?: string | null;
}

export interface Task {
  id: number;
  project_id: number;
  title: string;
  description: string | null;
  assignee_id: number | null;
  status: string;
  estimated_hours: number | null;
  actual_hours: number;
  due_date: string | null;
  started_at: string | null;
  completed_at: string | null;
  module_id: number | null;
  external_ref: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  assignee_id?: number | null;
  status?: string | null;
  estimated_hours?: number | null;
  due_date?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  module_id?: number | null;
  external_ref?: string | null;
}

export type TaskEventKind = "note" | "status_change";

export interface TaskEvent {
  id: number;
  task_id: number;
  kind: TaskEventKind;
  from_status: string | null;
  to_status: string | null;
  body: string | null;
  occurred_at: string;
  created_at: string;
}

// Carries a status transition to the backend. `occurred_at` lets the user
// backdate when the change actually happened; `body` is the note attached to
// it (mandatory when `to` is "paused").
export interface StatusChange {
  hours?: number;
  to: string;
  occurred_at?: string | null;
  body?: string | null;
}

export interface TimeLog {
  id: number;
  task_id: number;
  member_id: number;
  work_date: string;
  hours: number;
  daily_cost_snapshot_cents: number;
  notes: string | null;
  created_at: string;
}

export interface TimeLogInput {
  task_id: number;
  member_id: number;
  work_date: string;
  hours: number;
  notes?: string | null;
}

export interface TimeLogUpdateInput {
  work_date: string;
  hours: number;
  notes?: string | null;
}

export interface NextPayment {
  name: string;
  expected_amount_cents: number;
  outstanding_cents: number;
  expected_date: string | null;
}

export interface ProjectListStats {
  project_id: number;
  expected_payment_cents: number;
  actual_payment_cents: number;
  collection_rate: number;
  revenue_tax_exclusive_cents: number;
  profit_rate: number;
  next_payment: NextPayment | null;
}

export interface ProjectFinancialSummary {
  revenue_tax_inclusive_cents: number;
  revenue_tax_exclusive_cents: number;
  tax_amount_cents: number;
  general_cost_cents: number;
  labor_cost_cents: number;
  total_cost_cents: number;
  commission_cents: number;
  gross_profit_cents: number;
  net_realized_cents: number;
  profit_rate: number;
  expected_payment_cents: number;
  actual_payment_cents: number;
  collection_rate: number;
}

export interface BackupInfo {
  file_name: string;
  absolute_path: string;
  size_bytes: number;
  created_at: string;
}

export interface BackupStatus {
  last_backup_at: string | null;
  auto_count: number;
  should_auto_backup_now: boolean;
}

export interface Module {
  id: number;
  project_id: number;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ModuleInput {
  name: string;
  sort_order?: number | null;
}

export interface ModuleLaborStat {
  module_id: number | null;
  module_name: string | null;
  hours: number;
  cost_cents: number;
}

export interface ImportPreview {
  total_rows: number;
  member_names: string[];
  module_names: string[];
  pre_skip: { cancelled: number; already_imported: number };
}

export type MemberChoice =
  | { kind: "use_member"; member_id: number }
  | { kind: "unassigned" }
  | { kind: "skip_row" };

export type ModuleChoice =
  | { kind: "use_module"; module_id: number }
  | { kind: "create_with_name"; name: string }
  | { kind: "unassigned" };

export interface ImportReport {
  imported_tasks: number;
  imported_timelogs: number;
  skipped: {
    cancelled: number;
    already_imported: number;
    member_skipped: number;
  };
  failed: { row_no: number; zentao_id: string; error: string }[];
}

export interface YearReceiptRow {
  project_id: number;
  project_name: string;
  name: string;
  amount_inclusive_cents: number;
  received_at: string;
}
export interface YearProjectRow {
  project_id: number;
  project_name: string;
  received_inclusive_cents: number;
  received_exclusive_cents: number;
  general_cost_cents: number;
  commission_cents: number;
  net_cents: number;
}
export interface DashYearRow {
  year: number;
  received_inclusive_cents: number;
  received_exclusive_cents: number;
  general_cost_cents: number;
  commission_cents: number;
  net_cents: number;
  projects: YearProjectRow[];
  receipts: YearReceiptRow[];
}
export interface DashStatusRow {
  status: string;
  count: number;
  contract_inclusive_cents: number;
}
export interface DashReceivableRow {
  project_id: number;
  project_name: string;
  client_name: string;
  name: string;
  expected_amount_cents: number;
  outstanding_cents: number;
  expected_date: string;
  bucket: string; // "overdue" | "soon" | "future"
}
export interface RankRow {
  id: number;
  name: string;
  net_cents: number;
  received_inclusive_cents: number;
}
export interface DashTaskRow {
  task_id: number;
  project_id: number;
  project_name: string;
  title: string;
  assignee_name: string | null;
  status: string;
  due_date: string | null;
  overdue: boolean;
  started_at: string | null;
  completed_at: string | null;
  estimated_hours: number | null;
  actual_hours: number;
}
export interface DashboardSummary {
  archived_count: number;
  contract_total_inclusive_cents: number;
  revenue_exclusive_cents: number;
  commission_potential_cents: number;
  general_cost_cents: number;
  net_potential_cents: number;
  received_inclusive_cents: number;
  received_exclusive_cents: number;
  outstanding_cents: number;
  commission_realized_cents: number;
  net_realized_cents: number;
  by_year: DashYearRow[];
  by_status: DashStatusRow[];
  receivables: DashReceivableRow[];
  receivables_outstanding_cents: number;
  top_clients: RankRow[];
  top_projects: RankRow[];
  todo_tasks: DashTaskRow[];
  todo_task_count: number;
}

export type SearchHit = {
  kind: "project" | "task";
  id: number;
  title: string;
  subtitle: string | null;
  project_id: number;
};
