use std::process::Command;
use std::os::windows::process::CommandExt;
use std::sync::Mutex;
use crate::recording::types::{Device, DisplayDevice};
use log::{info, debug, error};
use windows::Win32::Graphics::Gdi::{
    EnumDisplayMonitors, GetMonitorInfoW, MONITORINFOEXW,
    MONITOR_DEFAULTTONEAREST,
};
use windows::Win32::Foundation::{BOOL, LPARAM, RECT};
use windows::Win32::UI::HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2};
use std::mem::zeroed;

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

// 显示器枚举回调函数的数据存储
static DISPLAY_LIST: Mutex<Vec<DisplayDevice>> = Mutex::new(Vec::new());

// 枚举显示器
pub fn list_displays() -> Result<Vec<DisplayDevice>, String> {
    info!("[Device] 枚举显示器...");

    // 设置 DPI 感知，确保获取正确的物理坐标
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    }

    // 清空列表
    if let Ok(mut list) = DISPLAY_LIST.lock() {
        list.clear();
    }

    // 调用 Windows API 枚举显示器
    unsafe {
        let result = EnumDisplayMonitors(
            None,
            None,
            Some(enum_monitor_callback),
            LPARAM(0),
        );

        if result.as_bool() {
            if let Ok(list) = DISPLAY_LIST.lock() {
                let displays = list.clone();
                info!("[Device] 发现 {} 个显示器", displays.len());
                for display in &displays {
                    info!("[Device] 显示器: {} ({}, {}) {}x{} {}",
                        display.name, display.x, display.y,
                        display.width, display.height,
                        if display.is_primary { "[主显示器]" } else { "" });
                }
                return Ok(displays);
            }
            Err("获取显示器列表失败".to_string())
        } else {
            error!("[Device] EnumDisplayMonitors 失败");
            Err("枚举显示器失败".to_string())
        }
    }
}

// 显示器枚举回调函数
unsafe extern "system" fn enum_monitor_callback(
    hmonitor: windows::Win32::Graphics::Gdi::HMONITOR,
    _hdc: windows::Win32::Graphics::Gdi::HDC,
    _lprect: *mut RECT,
    _lparam: LPARAM,
) -> BOOL {
    let mut monitor_info: MONITORINFOEXW = zeroed();
    monitor_info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;

    if GetMonitorInfoW(hmonitor, &mut monitor_info.monitorInfo).as_bool() {
        let rect = monitor_info.monitorInfo.rcMonitor;
        let is_primary = (monitor_info.monitorInfo.dwFlags & MONITOR_DEFAULTTONEAREST.0) != 0;

        // 从 MONITORINFOEXW 获取显示器名称
        let name = String::from_utf16_lossy(
            &monitor_info.szDevice[..monitor_info.szDevice.iter()
                .position(|&c| c == 0)
                .unwrap_or(monitor_info.szDevice.len())]
        );

        let display = DisplayDevice {
            id: name.clone(),
            name: if is_primary { format!("{} (主显示器)", name) } else { name.clone() },
            x: rect.left,
            y: rect.top,
            width: rect.right - rect.left,
            height: rect.bottom - rect.top,
            is_primary,
        };

        if let Ok(mut list) = DISPLAY_LIST.lock() {
            list.push(display);
        }
    }

    BOOL(1) // 继续枚举
}
