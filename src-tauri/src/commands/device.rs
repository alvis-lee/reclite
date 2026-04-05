use crate::device;
use crate::recording::types::Device;

#[tauri::command]
pub fn list_audio_devices() -> Result<Vec<Device>, String> {
    device::list_audio_devices()
}

#[tauri::command]
pub fn list_video_devices() -> Result<Vec<Device>, String> {
    device::list_video_devices()
}
