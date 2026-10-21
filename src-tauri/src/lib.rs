mod commands;
mod config;
mod device;
mod file_manager;
mod recording;
mod tray;

use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tokio::sync::Mutex as AsyncMutex;
use recording::manager::RecordingManager;
use commands::webm_recording::WebMRecordingManager;
use config::AppConfig;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // 全局快捷键触发后统一发控制事件, 由前端按当前模式与状态执行
    let toggle_record: Shortcut = "ctrl+shift+r".parse().expect("合法快捷键定义");
    let toggle_pause: Shortcut = "ctrl+shift+p".parse().expect("合法快捷键定义");

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let action = if shortcut == &toggle_record {
                        "toggle-record"
                    } else if shortcut == &toggle_pause {
                        "toggle-pause"
                    } else {
                        return;
                    };
                    let _ = app.emit("control:request", serde_json::json!({ "action": action }));
                })
                .build(),
        )
        .manage(AsyncMutex::new(RecordingManager::new()))
        .manage(Mutex::new(WebMRecordingManager::new(
            PathBuf::from(".")  // 占位，在 setup 中更新
        )))
        .invoke_handler(tauri::generate_handler![
            commands::recording::start_recording,
            commands::recording::pause_recording,
            commands::recording::resume_recording,
            commands::recording::stop_recording,
            commands::recording::get_save_path,
            commands::recording::set_save_path,
            commands::recording::move_recording_file,
            commands::device::list_audio_devices,
            commands::device::list_video_devices,
            commands::device::list_displays,
            commands::config::get_log_dir,
            commands::config::set_log_dir,
            commands::config::get_ask_save_location,
            commands::config::set_ask_save_location,
            commands::file::delete_file,
            commands::file::rename_file,
            commands::webm_recording::start_webm_recording,
            commands::webm_recording::stop_webm_recording,
            commands::webm_recording::get_webm_save_path,
            commands::webm_recording::set_webm_save_path,
            tray::sync_recording_state,
            tray::update_tray_elapsed,
        ])
        .setup(|app| {
            // 初始化系统托盘
            tray::setup_tray(app)?;

            // 关闭主窗口时隐藏到托盘, 不退出应用 (录制与全局快捷键继续有效)
            if let Some(window) = app.get_webview_window("main") {
                let win = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win.hide();
                    }
                });
            }

            // 读取应用配置
            let app_data_dir = app.path().app_data_dir()?;
            let app_config = AppConfig::load(&app_data_dir);

            // 从配置恢复保存路径到 RecordingManager
            if let Some(ref save_dir) = app_config.save_dir {
                if !save_dir.is_empty() {
                    let manager = app.state::<AsyncMutex<RecordingManager>>();
                    let mut m = manager.blocking_lock();
                    m.set_save_dir(save_dir.clone());

                    // WebMRecordingManager 也使用相同保存路径
                    let webm_manager = app.state::<Mutex<WebMRecordingManager>>();
                    let mut wm = webm_manager.lock().unwrap();
                    wm.set_save_dir(save_dir.clone());
                }
            }

            // 如果没有配置保存路径，使用应用数据目录
            {
                let webm_manager = app.state::<Mutex<WebMRecordingManager>>();
                let m = webm_manager.lock().unwrap();
                let current_dir = m.save_dir();
                if current_dir.is_empty() || current_dir == "." {
                    drop(m);
                    let mut m = webm_manager.lock().unwrap();
                    let recordings_dir = app_data_dir.join("recordings");
                    m.set_save_dir(recordings_dir.to_string_lossy().to_string());

                    if let Err(e) = std::fs::create_dir_all(&recordings_dir) {
                        log::warn!("创建录制目录失败: {}", e);
                    }
                }
            }

            // 日志文件名: YYYYMMDD.log
            let log_name = chrono::Local::now().format("%Y%m%d").to_string();

            // 根据配置选择日志目标目录
            let log_target = match &app_config.log_dir {
                Some(dir) if !dir.is_empty() => {
                    tauri_plugin_log::Target::new(
                        tauri_plugin_log::TargetKind::Folder {
                            path: PathBuf::from(dir),
                            file_name: Some(log_name),
                        },
                    )
                }
                _ => {
                    tauri_plugin_log::Target::new(
                        tauri_plugin_log::TargetKind::LogDir {
                            file_name: Some(log_name),
                        },
                    )
                }
            };

            app.handle().plugin(
                tauri_plugin_log::Builder::default()
                    .targets([
                        log_target,
                        tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
                        tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Webview),
                    ])
                    .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepOne)
                    .max_file_size(400_000)
                    .level(log::LevelFilter::Info)
                    .timezone_strategy(tauri_plugin_log::TimezoneStrategy::UseLocal)
                    .format(|out, message, record| {
                        // webview 日志统一使用 frontend 作为 target
                        let target = if record.target().starts_with("webview:") {
                            "frontend"
                        } else {
                            record.target()
                        };
                        out.finish(format_args!(
                            "[{}][{}][{}] {}",
                            chrono::Local::now().format("%H:%M:%S%.3f"),
                            record.level(),
                            target,
                            message
                        ))
                    })
                    .build(),
            )?;

            // 写入启动标识日志，便于区分不同启动实例
            let start_time = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
            log::info!("========================================");
            log::info!("RecLite 应用启动");
            log::info!("启动时间: {}", start_time);
            log::info!("========================================");

            // 注册全局快捷键 (放在日志插件注册后, 失败信息可写入日志文件)
            let shortcuts = app.global_shortcut();
            if let Err(e) = shortcuts.register("ctrl+shift+r") {
                log::warn!("注册全局快捷键 Ctrl+Shift+R 失败: {}", e);
            }
            if let Err(e) = shortcuts.register("ctrl+shift+p") {
                log::warn!("注册全局快捷键 Ctrl+Shift+P 失败: {}", e);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
