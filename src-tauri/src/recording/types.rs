use serde::{Deserialize, Serialize};
use std::path::PathBuf;

// 6 种录制模式，serde 使用 kebab-case 与前端对应
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum RecordingMode {
    AudioOnly,
    ScreenOnly,
    CameraOnly,
    ScreenAudio,
    CameraAudio,
    ScreenCameraAudio,
}

// 录制状态
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum RecordingState {
    Idle,
    Recording,
    Paused,
    Saving,
}

// 设备信息
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Device {
    pub name: String,
    pub id: String,
}

// 显示器信息
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DisplayDevice {
    pub id: String,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub is_primary: bool,
}

// 录制启动参数（从前端传入）
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingOptions {
    pub mode: RecordingMode,
    pub audio_device: Option<String>,
    pub video_device: Option<String>,
    pub display: Option<DisplayDevice>,
}

// 录制保存结果（返回给前端）
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingResult {
    pub path: String,
    pub filename: String,
    pub size_bytes: u64,
}

// 模式配置：各模式需要哪些信号源
impl RecordingMode {
    pub fn needs_audio(&self) -> bool {
        matches!(
            self,
            RecordingMode::AudioOnly
                | RecordingMode::ScreenAudio
                | RecordingMode::CameraAudio
                | RecordingMode::ScreenCameraAudio
        )
    }

    pub fn needs_screen(&self) -> bool {
        matches!(
            self,
            RecordingMode::ScreenOnly
                | RecordingMode::ScreenAudio
                | RecordingMode::ScreenCameraAudio
        )
    }

    pub fn needs_camera(&self) -> bool {
        matches!(
            self,
            RecordingMode::CameraOnly
                | RecordingMode::CameraAudio
                | RecordingMode::ScreenCameraAudio
        )
    }

    pub fn needs_pip(&self) -> bool {
        self == &RecordingMode::ScreenCameraAudio
    }

    // 输出文件扩展名
    pub fn output_ext(&self) -> &str {
        if self == &RecordingMode::AudioOnly {
            "mp3"
        } else {
            "mp4"
        }
    }

    // 生成输出文件路径
    pub fn output_path(&self, save_dir: &PathBuf) -> PathBuf {
        let timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S");
        let filename = format!("RecLite_{}.{}", timestamp, self.output_ext());
        save_dir.join(filename)
    }
}
