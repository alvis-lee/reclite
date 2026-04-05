use crate::config::AppConfig;
use tauri::{Manager, AppHandle};

#[tauri::command]
pub async fn get_log_dir(app: AppHandle) -> Result<Option<String>, String> {
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| format!("获取应用数据目录失败: {}", e))?;
    let config = AppConfig::load(&app_data_dir);
    Ok(config.log_dir)
}

#[tauri::command]
pub async fn set_log_dir(app: AppHandle, path: String) -> Result<(), String> {
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| format!("获取应用数据目录失败: {}", e))?;
    let mut config = AppConfig::load(&app_data_dir);
    // 传入空字符串表示重置为默认
    config.log_dir = if path.is_empty() { None } else { Some(path) };
    config.save(&app_data_dir)
}

#[tauri::command]
pub async fn get_ask_save_location(app: AppHandle) -> Result<bool, String> {
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| format!("获取应用数据目录失败: {}", e))?;
    let config = AppConfig::load(&app_data_dir);
    Ok(config.ask_save_location)
}

#[tauri::command]
pub async fn set_ask_save_location(app: AppHandle, value: bool) -> Result<(), String> {
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| format!("获取应用数据目录失败: {}", e))?;
    let mut config = AppConfig::load(&app_data_dir);
    config.ask_save_location = value;
    config.save(&app_data_dir)
}
