use crate::domain::soft_delete;
use crate::error::{AppError, AppResult};
use crate::state::AppState;
use chrono::NaiveDate;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize)]
pub struct PaymentReceipt {
    pub id: i64,
    pub payment_id: i64,
    pub amount_cents: i64,
    pub received_at: String,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ContractPayment {
    pub id: i64,
    pub project_id: i64,
    pub name: String,
    pub expected_amount_cents: i64,
    pub expected_date: Option<String>,
    /// Sum of all receipts; None when nothing has been received yet.
    pub actual_amount_cents: Option<i64>,
    /// Date of the latest receipt.
    pub actual_received_at: Option<String>,
    pub outstanding_cents: i64,
    /// "unreceived" | "partial" | "received" | "settled"
    pub status: String,
    pub settled_at: Option<String>,
    pub sort_order: i64,
    pub notes: Option<String>,
    pub receipts: Vec<PaymentReceipt>,
}

#[derive(Debug, Deserialize)]
pub struct PaymentInput {
    pub name: String,
    pub expected_amount_cents: i64,
    pub expected_date: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReceiptInput {
    pub amount_cents: i64,
    pub received_at: String,
    pub notes: Option<String>,
}

/// Payment row as stored, before receipts are attached.
struct PaymentBase {
    id: i64,
    project_id: i64,
    name: String,
    expected_amount_cents: i64,
    expected_date: Option<String>,
    settled_at: Option<String>,
    sort_order: i64,
    notes: Option<String>,
}

const PAYMENT_COLUMNS: &str =
    "id, project_id, name, expected_amount_cents, expected_date, settled_at, sort_order, notes";

fn row_to_base(row: &rusqlite::Row) -> rusqlite::Result<PaymentBase> {
    Ok(PaymentBase {
        id: row.get("id")?,
        project_id: row.get("project_id")?,
        name: row.get("name")?,
        expected_amount_cents: row.get("expected_amount_cents")?,
        expected_date: row.get("expected_date")?,
        settled_at: row.get("settled_at")?,
        sort_order: row.get("sort_order")?,
        notes: row.get("notes")?,
    })
}

fn row_to_receipt(row: &rusqlite::Row) -> rusqlite::Result<PaymentReceipt> {
    Ok(PaymentReceipt {
        id: row.get("id")?,
        payment_id: row.get("payment_id")?,
        amount_cents: row.get("amount_cents")?,
        received_at: row.get("received_at")?,
        notes: row.get("notes")?,
    })
}

/// A short-paid node counts as closed once settled; a fully paid node is "received"
/// regardless of the settle flag.
fn payment_status(expected: i64, received: i64, settled: bool) -> &'static str {
    if received >= expected {
        "received"
    } else if settled {
        "settled"
    } else if received == 0 {
        "unreceived"
    } else {
        "partial"
    }
}

fn assemble(base: PaymentBase, receipts: Vec<PaymentReceipt>) -> ContractPayment {
    let received: i64 = receipts.iter().map(|r| r.amount_cents).sum();
    let status = payment_status(base.expected_amount_cents, received, base.settled_at.is_some());
    let outstanding = match status {
        "unreceived" | "partial" => base.expected_amount_cents - received,
        _ => 0,
    };
    let last_received_at = receipts.iter().map(|r| r.received_at.clone()).max();
    ContractPayment {
        id: base.id,
        project_id: base.project_id,
        name: base.name,
        expected_amount_cents: base.expected_amount_cents,
        expected_date: base.expected_date,
        actual_amount_cents: if receipts.is_empty() { None } else { Some(received) },
        actual_received_at: last_received_at,
        outstanding_cents: outstanding,
        status: status.to_string(),
        settled_at: base.settled_at,
        sort_order: base.sort_order,
        notes: base.notes,
        receipts,
    }
}

fn validate(input: &PaymentInput) -> AppResult<()> {
    let name = input.name.trim();
    if name.is_empty() || name.chars().count() > 60 {
        return Err(AppError::Validation(
            "收款节点名长度必须在 1–60 之间".into(),
        ));
    }
    if input.expected_amount_cents < 0 {
        return Err(AppError::Validation("预期金额不能为负".into()));
    }
    Ok(())
}

fn validate_receipt(input: &ReceiptInput) -> AppResult<()> {
    if input.amount_cents <= 0 {
        return Err(AppError::Validation("收款金额必须大于 0".into()));
    }
    let date = input.received_at.trim();
    if date.is_empty() {
        return Err(AppError::Validation("收款日期必填".into()));
    }
    NaiveDate::parse_from_str(date, "%Y-%m-%d")
        .map_err(|_| AppError::Validation(format!("收款日期格式无效: {}", date)))?;
    Ok(())
}

fn receipts_for_payment(conn: &Connection, payment_id: i64) -> AppResult<Vec<PaymentReceipt>> {
    let mut stmt = conn.prepare(
        "SELECT * FROM payment_receipts WHERE payment_id = ?1 ORDER BY received_at, id",
    )?;
    let rows = stmt.query_map([payment_id], row_to_receipt)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

pub(crate) fn list_impl(conn: &Connection, project_id: i64) -> AppResult<Vec<ContractPayment>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {PAYMENT_COLUMNS} FROM contract_payments
         WHERE project_id = ?1 AND deleted_at IS NULL
         ORDER BY sort_order ASC, id ASC"
    ))?;
    let bases: Vec<PaymentBase> = stmt
        .query_map([project_id], row_to_base)?
        .collect::<rusqlite::Result<_>>()?;

    let mut rstmt = conn.prepare(
        "SELECT r.* FROM payment_receipts r
         JOIN contract_payments cp ON cp.id = r.payment_id
         WHERE cp.project_id = ?1 AND cp.deleted_at IS NULL
         ORDER BY r.received_at, r.id",
    )?;
    let mut by_payment: HashMap<i64, Vec<PaymentReceipt>> = HashMap::new();
    for receipt in rstmt.query_map([project_id], row_to_receipt)? {
        let receipt = receipt?;
        by_payment.entry(receipt.payment_id).or_default().push(receipt);
    }

    Ok(bases
        .into_iter()
        .map(|base| {
            let receipts = by_payment.remove(&base.id).unwrap_or_default();
            assemble(base, receipts)
        })
        .collect())
}

pub(crate) fn get_impl(conn: &Connection, id: i64) -> AppResult<ContractPayment> {
    let base = conn
        .query_row(
            &format!(
                "SELECT {PAYMENT_COLUMNS} FROM contract_payments
                 WHERE id = ?1 AND deleted_at IS NULL"
            ),
            [id],
            row_to_base,
        )
        .map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => AppError::NotFound {
                entity: "contract_payment",
                id,
            },
            other => AppError::Db(other),
        })?;
    let receipts = receipts_for_payment(conn, id)?;
    Ok(assemble(base, receipts))
}

pub(crate) fn create_impl(
    conn: &Connection,
    project_id: i64,
    input: &PaymentInput,
) -> AppResult<ContractPayment> {
    validate(input)?;
    let next_order: i64 = conn.query_row(
        "SELECT COALESCE(MAX(sort_order), -1) + 1 FROM contract_payments WHERE project_id = ?1",
        [project_id],
        |r| r.get(0),
    )?;
    conn.execute(
        "INSERT INTO contract_payments(project_id, name, expected_amount_cents,
                                       expected_date, sort_order, notes)
         VALUES(?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![
            project_id,
            input.name.trim(),
            input.expected_amount_cents,
            input.expected_date.as_deref(),
            next_order,
            input.notes.as_deref(),
        ],
    )?;
    let id = conn.last_insert_rowid();
    get_impl(conn, id)
}

pub(crate) fn update_impl(
    conn: &Connection,
    id: i64,
    input: &PaymentInput,
) -> AppResult<ContractPayment> {
    validate(input)?;
    // Cheap existence check so we return NotFound rather than falling through to a 0-row UPDATE
    // that would only surface as NotFound after the invalid data was already validated. Guards
    // the "wrong error type for missing entity" pattern (M2 review F2 carry-over).
    let _existing = get_impl(conn, id)?;
    let n = conn.execute(
        "UPDATE contract_payments SET
            name = ?1,
            expected_amount_cents = ?2,
            expected_date = ?3,
            notes = ?4
         WHERE id = ?5 AND deleted_at IS NULL",
        rusqlite::params![
            input.name.trim(),
            input.expected_amount_cents,
            input.expected_date.as_deref(),
            input.notes.as_deref(),
            id,
        ],
    )?;
    if n == 0 {
        return Err(AppError::NotFound {
            entity: "contract_payment",
            id,
        });
    }
    get_impl(conn, id)
}

pub(crate) fn delete_impl(conn: &Connection, id: i64) -> AppResult<()> {
    soft_delete::soft_delete_payment(conn, id)
}

/// Payment id of a receipt whose node is still live.
fn live_receipt_payment_id(conn: &Connection, receipt_id: i64) -> AppResult<i64> {
    conn.query_row(
        "SELECT r.payment_id FROM payment_receipts r
         JOIN contract_payments cp ON cp.id = r.payment_id
         WHERE r.id = ?1 AND cp.deleted_at IS NULL",
        [receipt_id],
        |r| r.get(0),
    )
    .map_err(|e| match e {
        rusqlite::Error::QueryReturnedNoRows => AppError::NotFound {
            entity: "payment_receipt",
            id: receipt_id,
        },
        other => AppError::Db(other),
    })
}

pub(crate) fn add_receipt_impl(
    conn: &Connection,
    payment_id: i64,
    input: &ReceiptInput,
) -> AppResult<ContractPayment> {
    validate_receipt(input)?;
    let _existing = get_impl(conn, payment_id)?;
    conn.execute(
        "INSERT INTO payment_receipts(payment_id, amount_cents, received_at, notes)
         VALUES(?1, ?2, ?3, ?4)",
        rusqlite::params![
            payment_id,
            input.amount_cents,
            input.received_at.trim(),
            input.notes.as_deref(),
        ],
    )?;
    get_impl(conn, payment_id)
}

pub(crate) fn update_receipt_impl(
    conn: &Connection,
    receipt_id: i64,
    input: &ReceiptInput,
) -> AppResult<ContractPayment> {
    validate_receipt(input)?;
    let payment_id = live_receipt_payment_id(conn, receipt_id)?;
    conn.execute(
        "UPDATE payment_receipts SET amount_cents = ?1, received_at = ?2, notes = ?3
         WHERE id = ?4",
        rusqlite::params![
            input.amount_cents,
            input.received_at.trim(),
            input.notes.as_deref(),
            receipt_id,
        ],
    )?;
    get_impl(conn, payment_id)
}

pub(crate) fn delete_receipt_impl(conn: &Connection, receipt_id: i64) -> AppResult<ContractPayment> {
    let payment_id = live_receipt_payment_id(conn, receipt_id)?;
    conn.execute("DELETE FROM payment_receipts WHERE id = ?1", [receipt_id])?;
    get_impl(conn, payment_id)
}

pub(crate) fn settle_impl(conn: &Connection, id: i64) -> AppResult<ContractPayment> {
    let existing = get_impl(conn, id)?;
    if existing.outstanding_cents <= 0 {
        return Err(AppError::Validation("该收款节点没有未收金额，无需结清".into()));
    }
    conn.execute(
        "UPDATE contract_payments SET settled_at = date('now','localtime')
         WHERE id = ?1 AND deleted_at IS NULL",
        [id],
    )?;
    get_impl(conn, id)
}

pub(crate) fn unsettle_impl(conn: &Connection, id: i64) -> AppResult<ContractPayment> {
    let _existing = get_impl(conn, id)?;
    conn.execute(
        "UPDATE contract_payments SET settled_at = NULL WHERE id = ?1 AND deleted_at IS NULL",
        [id],
    )?;
    get_impl(conn, id)
}

fn with_conn<R>(
    state: &tauri::State<AppState>,
    f: impl FnOnce(&Connection) -> AppResult<R>,
) -> AppResult<R> {
    let guard = state.conn.lock().unwrap();
    let conn = guard.as_ref().ok_or(AppError::Locked)?;
    f(conn)
}

#[tauri::command]
pub fn list_payments(
    state: tauri::State<AppState>,
    project_id: i64,
) -> AppResult<Vec<ContractPayment>> {
    with_conn(&state, |c| list_impl(c, project_id))
}
#[tauri::command]
pub fn get_payment(state: tauri::State<AppState>, id: i64) -> AppResult<ContractPayment> {
    with_conn(&state, |c| get_impl(c, id))
}
#[tauri::command]
pub fn create_payment(
    state: tauri::State<AppState>,
    project_id: i64,
    input: PaymentInput,
) -> AppResult<ContractPayment> {
    with_conn(&state, |c| create_impl(c, project_id, &input))
}
#[tauri::command]
pub fn update_payment(
    state: tauri::State<AppState>,
    id: i64,
    input: PaymentInput,
) -> AppResult<ContractPayment> {
    with_conn(&state, |c| update_impl(c, id, &input))
}
#[tauri::command]
pub fn delete_payment(state: tauri::State<AppState>, id: i64) -> AppResult<()> {
    with_conn(&state, |c| delete_impl(c, id))
}
#[tauri::command]
pub fn add_payment_receipt(
    state: tauri::State<AppState>,
    payment_id: i64,
    input: ReceiptInput,
) -> AppResult<ContractPayment> {
    with_conn(&state, |c| add_receipt_impl(c, payment_id, &input))
}
#[tauri::command]
pub fn update_payment_receipt(
    state: tauri::State<AppState>,
    id: i64,
    input: ReceiptInput,
) -> AppResult<ContractPayment> {
    with_conn(&state, |c| update_receipt_impl(c, id, &input))
}
#[tauri::command]
pub fn delete_payment_receipt(state: tauri::State<AppState>, id: i64) -> AppResult<ContractPayment> {
    with_conn(&state, |c| delete_receipt_impl(c, id))
}
#[tauri::command]
pub fn settle_payment(state: tauri::State<AppState>, id: i64) -> AppResult<ContractPayment> {
    with_conn(&state, |c| settle_impl(c, id))
}
#[tauri::command]
pub fn unsettle_payment(state: tauri::State<AppState>, id: i64) -> AppResult<ContractPayment> {
    with_conn(&state, |c| unsettle_impl(c, id))
}
