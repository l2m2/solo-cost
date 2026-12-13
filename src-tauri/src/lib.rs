mod commands;
mod db;
mod domain;
mod error;
mod state;

use crate::error::AppResult;
use crate::state::AppState;
use tauri::Manager;

#[tauri::command]
fn ping() -> AppResult<String> {
    Ok("pong".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .init();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::default())
        .setup(|app| {
            let version = app.package_info().version.to_string();
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title(&format!("沃工本 v{version}"));
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ping,
            commands::auth::is_initialized,
            commands::auth::setup,
            commands::auth::unlock,
            commands::auth::lock,
            commands::backup::list_backups,
            commands::backup::create_backup_now,
            commands::backup::maybe_run_auto_backup,
            commands::backup::export_plaintext_backup,
            commands::backup::get_backup_status,
            commands::backup::restore_from_backup,
            commands::chatgpt_report::export_chatgpt_report,
            commands::companies::list_companies,
            commands::companies::get_company,
            commands::companies::create_company,
            commands::companies::update_company,
            commands::companies::get_current_company_id,
            commands::companies::set_current_company,
            commands::clients::list_clients,
            commands::clients::get_client,
            commands::clients::create_client,
            commands::clients::update_client,
            commands::clients::delete_client,
            commands::categories::list_categories,
            commands::categories::create_category,
            commands::categories::update_category,
            commands::categories::delete_category,
            commands::categories::seed_preset_categories_if_empty,
            commands::projects::list_projects,
            commands::projects::get_project,
            commands::projects::create_project,
            commands::projects::update_project,
            commands::projects::set_project_status,
            commands::projects::list_project_status_events,
            commands::projects::delete_project,
            commands::projects::get_project_financial_summary,
            commands::projects::list_project_stats,
            commands::search::search,
            commands::costs::list_cost_entries,
            commands::costs::create_cost_entry,
            commands::costs::update_cost_entry,
            commands::costs::delete_cost_entry,
            commands::costs::get_project_cost_summary,
            commands::dashboard::get_dashboard,
            commands::trash::list_trash,
            commands::trash::restore_trash_item,
            commands::trash::purge_trash_item,
            commands::trash::purge_expired_trash,
            commands::members::list_members,
            commands::members::get_member,
            commands::members::create_member,
            commands::members::update_member,
            commands::members::set_member_active,
            commands::members::delete_member,
            commands::payments::list_payments,
            commands::payments::get_payment,
            commands::payments::create_payment,
            commands::payments::update_payment,
            commands::payments::delete_payment,
            commands::payments::add_payment_receipt,
            commands::payments::update_payment_receipt,
            commands::payments::delete_payment_receipt,
            commands::payments::settle_payment,
            commands::payments::unsettle_payment,
            commands::modules::list_modules,
            commands::modules::create_module,
            commands::modules::update_module,
            commands::modules::delete_module,
            commands::modules::get_module_labor_stats,
            commands::zentao_import::preview_zentao_csv,
            commands::zentao_import::execute_zentao_import,
            commands::tasks::list_tasks,
            commands::tasks::get_task,
            commands::tasks::create_task,
            commands::tasks::update_task,
            commands::tasks::set_task_status,
            commands::tasks::delete_task,
            commands::task_events::list_task_events,
            commands::task_events::create_task_note,
            commands::task_events::update_task_note,
            commands::task_events::delete_task_note,
            commands::timelogs::list_time_logs_by_task,
            commands::timelogs::list_time_logs_by_project,
            commands::timelogs::create_time_log,
            commands::timelogs::update_time_log,
            commands::timelogs::delete_time_log,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
