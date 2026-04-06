use std::sync::Mutex;
use std::path::PathBuf;
use log::{info, error, warn};
use std::process::Command;

pub struct WebMRecordingManager {
    webm_path: Option<PathBuf>,
    save_dir: PathBuf,
    convert_to_mp4: bool,
}

impl WebMRecordingManager {
    pub fn new(save_dir: PathBuf) -> Self {
        Self {
            webm_path: None,
            save_dir,
            convert_to_mp4: false,
        }
    }

    pub fn set_save_dir(&mut self, dir: String) {
        self.save_dir = PathBuf::from(dir);
    }

    pub fn save_dir(&self) -> String {
        self.save_dir.to_string_lossy().to_string()
    }
}

#[tauri::command]
pub fn start_webm_recording(
    state: tauri::State<'_, Mutex<WebMRecordingManager>>,
    convert_to_mp4: bool,
) -> Result<String, String> {
    info!("[Command:start_webm_recording] 接收到开始录制请求");

    let mut manager = state.lock().map_err(|e| {
        error!("[Command:start_webm_recording] 获取状态锁失败: {}", e);
        format!("获取状态锁失败: {}", e)
    })?;

    if manager.webm_path.is_some() {
        return Err("录制已在进行中".to_string());
    }

    let timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S").to_string();
    let webm_path = manager.save_dir.join(format!("RecLite_{}.webm", timestamp));

    manager.webm_path = Some(webm_path.clone());
    manager.convert_to_mp4 = convert_to_mp4;

    info!("[Command:start_webm_recording] 录制路径: {}", webm_path.display());
    Ok(webm_path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn stop_webm_recording(
    state: tauri::State<'_, Mutex<WebMRecordingManager>>,
) -> Result<(String, u64), String> {
    info!("[Command:stop_webm_recording] 接收到停止录制请求");

    let mut manager = state.lock().map_err(|e| {
        error!("[Command:stop_webm_recording] 获取状态锁失败: {}", e);
        format!("获取状态锁失败: {}", e)
    })?;

    if let Some(webm_path) = manager.webm_path.take() {
        let convert_to_mp4 = manager.convert_to_mp4;

        if convert_to_mp4 {
            match convert_webm_to_mp4(&webm_path) {
                Ok(mp4_path) => {
                    let mp4_size = std::fs::metadata(&mp4_path)
                        .map(|m| m.len())
                        .unwrap_or(0);

                    match std::fs::remove_file(&webm_path) {
                        Ok(_) => info!("[Command:stop_webm_recording] 已删除 WebM 文件: {:?}", webm_path),
                        Err(e) => warn!("[Command:stop_webm_recording] 删除 WebM 文件失败: {}", e),
                    }

                    info!("[Command:stop_webm_recording] 转码完成: {}, {} bytes", mp4_path.display(), mp4_size);
                    Ok((mp4_path.to_string_lossy().to_string(), mp4_size))
                }
                Err(e) => {
                    warn!("[Command:stop_webm_recording] 转码失败，保留 WebM: {}", e);
                    let webm_size = std::fs::metadata(&webm_path)
                        .map(|m| m.len())
                        .unwrap_or(0);
                    Ok((webm_path.to_string_lossy().to_string(), webm_size))
                }
            }
        } else {
            let webm_size = std::fs::metadata(&webm_path)
                .map(|m| m.len())
                .unwrap_or(0);
            info!("[Command:stop_webm_recording] 录制完成: {}, {} bytes", webm_path.display(), webm_size);
            Ok((webm_path.to_string_lossy().to_string(), webm_size))
        }
    } else {
        Err("录制未开始".to_string())
    }
}

fn convert_webm_to_mp4(webm_path: &PathBuf) -> Result<PathBuf, String> {
    let mp4_path = webm_path.with_extension("mp4");

    info!("[WebM] 转码 WebM → MP4: {:?}", mp4_path);

    let status = Command::new("ffmpeg")
        .args([
            "-i", &webm_path.to_string_lossy(),
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            "-y",
            &mp4_path.to_string_lossy(),
        ])
        .output()
        .map_err(|e| {
            error!("[WebM] 启动 FFmpeg 失败: {}", e);
            format!("启动 FFmpeg 失败: {}", e)
        })?;

    if !status.status.success() {
        let stderr = String::from_utf8_lossy(&status.stderr);
        error!("[WebM] FFmpeg 转码失败: {}", stderr);
        return Err(format!("FFmpeg 转码失败: {}", stderr));
    }

    info!("[WebM] 转码完成: {:?}", mp4_path);
    Ok(mp4_path)
}

#[tauri::command]
pub fn get_webm_save_path(
    state: tauri::State<'_, Mutex<WebMRecordingManager>>,
) -> Result<String, String> {
    let manager = state.lock().map_err(|e| {
        error!("[Command:get_webm_save_path] 获取状态锁失败: {}", e);
        format!("获取状态锁失败: {}", e)
    })?;
    Ok(manager.save_dir())
}

#[tauri::command]
pub fn set_webm_save_path(
    state: tauri::State<'_, Mutex<WebMRecordingManager>>,
    path: String,
) -> Result<(), String> {
    info!("[Command:set_webm_save_path] 设置保存路径: {}", path);
    let mut manager = state.lock().map_err(|e| {
        error!("[Command:set_webm_save_path] 获取状态锁失败: {}", e);
        format!("获取状态锁失败: {}", e)
    })?;
    manager.set_save_dir(path);
    Ok(())
}
