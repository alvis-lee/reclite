use std::path::PathBuf;
use tokio::sync::Mutex;
use tauri::{Manager, AppHandle, State};
use crate::recording::manager::RecordingManager;
use crate::recording::types::{RecordingOptions, RecordingResult};
use crate::file_manager;
use crate::config::AppConfig;

#[tauri::command]
pub async fn start_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
    options: RecordingOptions,
) -> Result<(), String> {
    let mut manager = state.lock().await;
    manager.start(&app, options).await
}

#[tauri::command]
pub async fn pause_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
) -> Result<(), String> {
    let mut manager = state.lock().await;
    manager.pause(&app).await
}

#[tauri::command]
pub async fn resume_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
) -> Result<(), String> {
    let mut manager = state.lock().await;
    manager.resume(&app).await
}

#[tauri::command]
pub async fn stop_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
) -> Result<RecordingResult, String> {
    let mut manager = state.lock().await;
    manager.stop(&app).await
}

#[tauri::command]
pub async fn get_save_path(
    state: State<'_, Mutex<RecordingManager>>,
) -> Result<String, String> {
    let manager = state.lock().await;
    Ok(manager.save_dir().to_string())
}

#[tauri::command]
pub async fn set_save_path(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
    path: String,
) -> Result<(), String> {
    let mut manager = state.lock().await;
    manager.set_save_dir(path.clone());

    // 持久化到配置文件
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| format!("获取应用数据目录失败: {}", e))?;
    let mut config = AppConfig::load(&app_data_dir);
    config.save_dir = Some(path);
    config.save(&app_data_dir)?;

    Ok(())
}

#[tauri::command]
pub async fn move_recording_file(
    from_path: String,
    to_dir: String,
) -> Result<String, String> {
    let src = PathBuf::from(&from_path);
    let dest = PathBuf::from(&to_dir);
    let new_path = file_manager::move_file(&src, &dest)?;
    Ok(new_path.to_string_lossy().to_string())
}
