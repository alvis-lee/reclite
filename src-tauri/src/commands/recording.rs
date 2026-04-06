use std::path::PathBuf;
use std::sync::Mutex as StdMutex;
use tokio::sync::Mutex;
use tauri::{Manager, AppHandle, State};
use crate::recording::manager::RecordingManager;
use crate::recording::types::{RecordingOptions, RecordingResult};
use crate::commands::webm_recording::WebMRecordingManager;
use crate::file_manager;
use crate::config::AppConfig;
use log::{info, error};

#[tauri::command]
pub async fn start_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
    options: RecordingOptions,
) -> Result<(), String> {
    info!("[Command:start_recording] 接收到开始录制请求");
    let mut manager = state.lock().await;
    let result = manager.start(&app, options).await;
    match &result {
        Ok(_) => info!("[Command:start_recording] 开始录制成功"),
        Err(e) => error!("[Command:start_recording] 开始录制失败: {}", e),
    }
    result
}

#[tauri::command]
pub async fn pause_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
) -> Result<(), String> {
    info!("[Command:pause_recording] 接收到暂停录制请求");
    let mut manager = state.lock().await;
    let result = manager.pause(&app).await;
    match &result {
        Ok(_) => info!("[Command:pause_recording] 暂停录制成功"),
        Err(e) => error!("[Command:pause_recording] 暂停录制失败: {}", e),
    }
    result
}

#[tauri::command]
pub async fn resume_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
) -> Result<(), String> {
    info!("[Command:resume_recording] 接收到恢复录制请求");
    let mut manager = state.lock().await;
    let result = manager.resume(&app).await;
    match &result {
        Ok(_) => info!("[Command:resume_recording] 恢复录制成功"),
        Err(e) => error!("[Command:resume_recording] 恢复录制失败: {}", e),
    }
    result
}

#[tauri::command]
pub async fn stop_recording(
    state: State<'_, Mutex<RecordingManager>>,
    app: AppHandle,
) -> Result<RecordingResult, String> {
    info!("[Command:stop_recording] 接收到停止录制请求");
    let mut manager = state.lock().await;
    let result = manager.stop(&app).await;
    match &result {
        Ok(r) => info!("[Command:stop_recording] 停止录制成功，文件: {}, 大小: {} bytes", r.filename, r.size_bytes),
        Err(e) => error!("[Command:stop_recording] 停止录制失败: {}", e),
    }
    result
}

#[tauri::command]
pub async fn get_save_path(
    state: State<'_, Mutex<RecordingManager>>,
) -> Result<String, String> {
    let manager = state.lock().await;
    let path = manager.save_dir().to_string();
    info!("[Command:get_save_path] 当前保存路径: {}", path);
    Ok(path)
}

#[tauri::command]
pub async fn set_save_path(
    state: State<'_, Mutex<RecordingManager>>,
    webm_state: State<'_, StdMutex<WebMRecordingManager>>,
    app: AppHandle,
    path: String,
) -> Result<(), String> {
    info!("[Command:set_save_path] 设置保存路径: {}", path);
    let mut manager = state.lock().await;
    manager.set_save_dir(path.clone());

    // 同步更新 WebMRecordingManager
    {
        let mut webm_manager = webm_state.lock().map_err(|e| {
            error!("[Command:set_save_path] 获取 WebM 状态锁失败: {}", e);
            format!("获取 WebM 状态锁失败: {}", e)
        })?;
        webm_manager.set_save_dir(path.clone());
    }

    // 持久化到配置文件
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| {
            error!("[Command:set_save_path] 获取应用数据目录失败: {}", e);
            format!("获取应用数据目录失败: {}", e)
        })?;
    let mut config = AppConfig::load(&app_data_dir);
    config.save_dir = Some(path);
    config.save(&app_data_dir)?;

    info!("[Command:set_save_path] 保存路径已持久化到配置");
    Ok(())
}

#[tauri::command]
pub async fn move_recording_file(
    from_path: String,
    to_dir: String,
) -> Result<String, String> {
    info!("[Command:move_recording_file] 移动文件从 {} 到 {}", from_path, to_dir);
    let src = PathBuf::from(&from_path);
    let dest = PathBuf::from(&to_dir);
    let new_path = file_manager::move_file(&src, &dest)?;
    info!("[Command:move_recording_file] 文件已移动到: {:?}", new_path);
    Ok(new_path.to_string_lossy().to_string())
}
