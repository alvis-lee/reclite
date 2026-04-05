mod commands;
mod device;
mod file_manager;
mod recording;
mod tray;

use tokio::sync::Mutex;
use recording::manager::RecordingManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .manage(Mutex::new(RecordingManager::new()))
        .invoke_handler(tauri::generate_handler![
            commands::recording::start_recording,
            commands::recording::pause_recording,
            commands::recording::resume_recording,
            commands::recording::stop_recording,
            commands::recording::get_save_path,
            commands::recording::set_save_path,
            commands::device::list_audio_devices,
            commands::device::list_video_devices,
        ])
        .setup(|app| {
            // 初始化系统托盘
            tray::setup_tray(app)?;

            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
