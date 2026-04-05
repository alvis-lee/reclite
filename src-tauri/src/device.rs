use std::process::Command;
use std::os::windows::process::CommandExt;
use crate::recording::types::Device;
use log::{info, debug, error};

// 通过 FFmpeg 枚举 dshow 设备
fn list_dshow_devices() -> Result<String, String> {
    info!("[Device] 开始枚举 dshow 设备...");
    
    let output = Command::new("ffmpeg")
        .args(["-list_devices", "true", "-f", "dshow", "-i", "dummy"])
        .creation_flags(0x00000008) // CREATE_NO_WINDOW
        .output()
        .map_err(|e| {
            error!("[Device] 执行 FFmpeg 枚举设备失败: {}", e);
            format!("执行 FFmpeg 失败: {}", e)
        })?;

    // FFmpeg 将设备列表输出到 stderr
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();
    debug!("[Device] FFmpeg 设备列表输出:\n{}", stderr);
    Ok(stderr)
}

// 从 FFmpeg 输出中解析设备列表
fn parse_devices(output: &str, device_type: &str) -> Vec<Device> {
    let mut devices = Vec::new();
    for line in output.lines() {
        // 匹配格式：[dshow @ ...] "设备名" (video) 或 (audio)
        if line.contains(&format!("({})", device_type)) && line.contains("\"") {
            if let Some(name) = extract_quoted_name(line) {
                debug!("[Device] 发现 {} 设备: {}", device_type, name);
                devices.push(Device {
                    id: name.clone(),
                    name,
                });
            }
        }
    }
    devices
}

// 从 FFmpeg 输出行中提取引号内的设备名
fn extract_quoted_name(line: &str) -> Option<String> {
    let start = line.find('"')?;
    let rest = &line[start + 1..];
    let end = rest.find('"')?;
    Some(rest[..end].to_string())
}

// 枚举音频设备
pub fn list_audio_devices() -> Result<Vec<Device>, String> {
    info!("[Device] 枚举音频设备...");
    let output = list_dshow_devices()?;
    let devices = parse_devices(&output, "audio");
    info!("[Device] 发现 {} 个音频设备", devices.len());
    for device in &devices {
        info!("[Device] 音频设备: {}", device.name);
    }
    Ok(devices)
}

// 枚举视频设备
pub fn list_video_devices() -> Result<Vec<Device>, String> {
    info!("[Device] 枚举视频设备...");
    let output = list_dshow_devices()?;
    let devices = parse_devices(&output, "video");
    info!("[Device] 发现 {} 个视频设备", devices.len());
    for device in &devices {
        info!("[Device] 视频设备: {}", device.name);
    }
    Ok(devices)
}
