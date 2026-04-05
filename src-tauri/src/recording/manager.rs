use tauri::{AppHandle, Emitter};
use crate::recording::types::{RecordingMode, RecordingOptions, RecordingResult, RecordingState};
use crate::recording::ffmpeg::FFmpegProcess;
use crate::recording::pipeline;
use crate::file_manager;

// 录制管理器：状态机 + FFmpeg 进程调度
pub struct RecordingManager {
    state: RecordingState,
    ffmpeg: Option<FFmpegProcess>,
    mode: Option<RecordingMode>,
    save_dir: String,
}

impl RecordingManager {
    pub fn new() -> Self {
        let default_dir = file_manager::get_default_save_dir();
        Self {
            state: RecordingState::Idle,
            ffmpeg: None,
            mode: None,
            save_dir: default_dir.to_string_lossy().to_string(),
        }
    }

    pub fn state(&self) -> &RecordingState {
        &self.state
    }

    pub fn save_dir(&self) -> &str {
        &self.save_dir
    }

    pub fn set_save_dir(&mut self, path: String) {
        self.save_dir = path;
    }

    /// 开始录制
    pub async fn start(
        &mut self,
        app: &AppHandle,
        options: RecordingOptions,
    ) -> Result<(), String> {
        // 前置检查：状态必须是 Idle
        if self.state != RecordingState::Idle {
            return Err(format!("当前状态无法开始录制: {:?}", self.state));
        }

        // 确保保存目录存在
        let save_path = std::path::PathBuf::from(&self.save_dir);
        file_manager::ensure_save_dir(&save_path)?;

        // 生成输出文件路径
        let output = options.mode.output_path(&save_path);

        // 构建 FFmpeg 参数
        let args = pipeline::build_args(
            &options.mode,
            options.audio_device.as_deref(),
            options.video_device.as_deref(),
            &output,
        )?;

        // 创建并启动 FFmpeg 进程
        let mut ffmpeg = FFmpegProcess::new(output);
        ffmpeg.spawn(args).await?;

        self.ffmpeg = Some(ffmpeg);
        self.mode = Some(options.mode.clone());
        self.state = RecordingState::Recording;

        // 通知前端状态变更
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "recording"
        }));

        Ok(())
    }

    /// 暂停录制
    pub async fn pause(&mut self, app: &AppHandle) -> Result<(), String> {
        if self.state != RecordingState::Recording {
            return Err("当前状态无法暂停".to_string());
        }

        if let Some(ref ffmpeg) = self.ffmpeg {
            ffmpeg.pause().await?;
        }

        self.state = RecordingState::Paused;
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "paused"
        }));

        Ok(())
    }

    /// 恢复录制
    pub async fn resume(&mut self, app: &AppHandle) -> Result<(), String> {
        if self.state != RecordingState::Paused {
            return Err("当前状态无法恢复".to_string());
        }

        if let Some(ref ffmpeg) = self.ffmpeg {
            ffmpeg.resume().await?;
        }

        self.state = RecordingState::Recording;
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "recording"
        }));

        Ok(())
    }

    /// 停止录制
    pub async fn stop(&mut self, app: &AppHandle) -> Result<RecordingResult, String> {
        if self.state != RecordingState::Recording && self.state != RecordingState::Paused {
            return Err("当前状态无法停止".to_string());
        }

        self.state = RecordingState::Saving;
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "saving"
        }));

        // 停止 FFmpeg 进程
        if let Some(mut ffmpeg) = self.ffmpeg.take() {
            ffmpeg.stop().await?;
            let output_path = ffmpeg.output_path().clone();
            let filename = output_path
                .file_name()
                .map(|f| f.to_string_lossy().to_string())
                .unwrap_or_default();
            let size = file_manager::get_file_size(&output_path)?;

            let result = RecordingResult {
                path: output_path.to_string_lossy().to_string(),
                filename,
                size_bytes: size,
            };

            self.state = RecordingState::Idle;
            self.mode = None;

            // 通知前端
            let _ = app.emit("recording:saved", &result);
            let _ = app.emit("recording:state_changed", serde_json::json!({
                "state": "idle"
            }));

            return Ok(result);
        }

        self.state = RecordingState::Idle;
        Err("没有正在运行的录制进程".to_string())
    }
}
