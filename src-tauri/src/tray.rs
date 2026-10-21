use std::sync::Mutex;
use serde_json::json;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    App, AppHandle, Emitter, Manager,
};
use tauri_plugin_notification::NotificationExt;

use crate::recording::types::RecordingState;

// 托盘唯一标识, 供 update_tray 获取句柄
const TRAY_ID: &str = "reclite-tray";
// 录制控制事件: 托盘与全局快捷键统一经此交由前端执行
const CONTROL_EVENT: &str = "control:request";

// 托盘图标形态: 录制中显示红色 REC 图标, 其余显示应用默认图标
#[derive(Debug, Clone, Copy, PartialEq)]
enum IconKind {
    Default,
    Recording,
}

// 托盘 UI 状态: 由前端通过 sync_recording_state 同步, 是菜单/图标/tooltip 的数据源
pub struct TrayState {
    recording_state: RecordingState,
    elapsed_seconds: u64,
    shown_icon: IconKind,
    toggle_item: MenuItem<tauri::Wry>,
    stop_item: MenuItem<tauri::Wry>,
}

pub fn setup_tray(app: &App) -> Result<(), Box<dyn std::error::Error>> {
    let show = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
    let toggle_item = MenuItem::with_id(app, "record-toggle", "开始录制", true, None::<&str>)?;
    let stop_item = MenuItem::with_id(app, "stop", "停止录制", false, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&show, &toggle_item, &stop_item, &quit])?;

    TrayIconBuilder::with_id(TRAY_ID)
        .icon(app.default_window_icon().unwrap().clone())
        .menu(&menu)
        .tooltip("RecLite - 轻量录制工具")
        .on_menu_event(|app, event| handle_menu_event(app, event.id().as_ref()))
        .build(app)?;

    app.manage(Mutex::new(TrayState {
        recording_state: RecordingState::Idle,
        elapsed_seconds: 0,
        shown_icon: IconKind::Default,
        toggle_item,
        stop_item,
    }));

    Ok(())
}

fn handle_menu_event(app: &AppHandle, id: &str) {
    match id {
        "show" => {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }
        // 录制控制统一发给前端, 由前端按当前模式与状态执行
        "record-toggle" => {
            let _ = app.emit(CONTROL_EVENT, json!({ "action": "toggle-record" }));
        }
        "stop" => {
            let _ = app.emit(CONTROL_EVENT, json!({ "action": "stop" }));
        }
        "quit" => {
            let recording =
                app.state::<Mutex<TrayState>>().lock().unwrap().recording_state != RecordingState::Idle;
            if recording {
                let _ = app
                    .notification()
                    .builder()
                    .title("RecLite")
                    .body("录制进行中, 请先停止录制")
                    .show();
            } else {
                app.exit(0);
            }
        }
        _ => {}
    }
}

// 根据托盘状态刷新菜单文本/启用态/图标/tooltip; 图标仅在形态变化时重建
pub fn update_tray(app: &AppHandle) {
    let state = app.state::<Mutex<TrayState>>();
    let mut st = state.lock().unwrap();

    let (toggle_text, toggle_enabled, stop_enabled) = match st.recording_state {
        RecordingState::Idle => ("开始录制", true, false),
        RecordingState::Recording => ("暂停录制", true, true),
        RecordingState::Paused => ("恢复录制", true, true),
        RecordingState::Saving => ("正在保存...", false, false),
    };
    let _ = st.toggle_item.set_text(toggle_text);
    let _ = st.toggle_item.set_enabled(toggle_enabled);
    let _ = st.stop_item.set_enabled(stop_enabled);

    let desired_icon = match st.recording_state {
        RecordingState::Recording | RecordingState::Paused => IconKind::Recording,
        _ => IconKind::Default,
    };

    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        if desired_icon != st.shown_icon {
            let icon = match desired_icon {
                IconKind::Recording => recording_icon(),
                IconKind::Default => app.default_window_icon().expect("默认图标存在").clone(),
            };
            let _ = tray.set_icon(Some(icon));
            st.shown_icon = desired_icon;
        }
        let _ = tray.set_tooltip(Some(tray_tooltip(&st)));
    }
}

fn tray_tooltip(st: &TrayState) -> String {
    match st.recording_state {
        RecordingState::Idle => "RecLite - 轻量录制工具".to_string(),
        RecordingState::Saving => "RecLite - 正在保存...".to_string(),
        RecordingState::Recording => format!("RecLite - 录制中 {}", format_elapsed(st.elapsed_seconds)),
        RecordingState::Paused => format!("RecLite - 已暂停 {}", format_elapsed(st.elapsed_seconds)),
    }
}

fn format_elapsed(seconds: u64) -> String {
    format!("{:02}:{:02}:{:02}", seconds / 3600, (seconds % 3600) / 60, seconds % 60)
}

// 运行时生成录制中图标: 红色圆环包裹白色圆心, 边缘 1px 软过渡抗锯齿
fn recording_icon() -> tauri::image::Image<'static> {
    const SIZE: u32 = 32;
    let size_f = SIZE as f32;
    let mut rgba = vec![0u8; (SIZE * SIZE * 4) as usize];
    let center = (size_f - 1.0) / 2.0;
    let r_outer = size_f / 2.0 - 0.5;
    let r_inner = r_outer * 0.45;

    for y in 0..SIZE {
        for x in 0..SIZE {
            let dist = ((x as f32 - center).powi(2) + (y as f32 - center).powi(2)).sqrt();
            let idx = ((y * SIZE + x) * 4) as usize;
            if dist <= r_inner {
                rgba[idx..idx + 4].copy_from_slice(&[255, 255, 255, 255]);
            } else if dist < r_outer {
                let alpha = ((r_outer - dist).min(1.0) * 255.0) as u8;
                rgba[idx] = 232;
                rgba[idx + 1] = 51;
                rgba[idx + 2] = 51;
                rgba[idx + 3] = alpha;
            }
        }
    }
    tauri::image::Image::new_owned(rgba, SIZE, SIZE)
}

// 前端录制状态变化时同步 (FFmpeg 与 WebM 两条路径统一经此刷新托盘)
#[tauri::command]
pub fn sync_recording_state(app: AppHandle, state: RecordingState) {
    {
        let tray = app.state::<Mutex<TrayState>>();
        tray.lock().unwrap().recording_state = state;
    }
    update_tray(&app);
}

// 前端计时 tick 时同步托盘 tooltip 时长
#[tauri::command]
pub fn update_tray_elapsed(app: AppHandle, seconds: u64) {
    {
        let tray = app.state::<Mutex<TrayState>>();
        tray.lock().unwrap().elapsed_seconds = seconds;
    }
    update_tray(&app);
}
