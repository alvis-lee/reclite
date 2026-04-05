use std::time::Instant;
use tauri::{AppHandle, Emitter};
use crate::recording::types::{RecordingMode, RecordingOptions, RecordingResult, RecordingState};
use crate::recording::ffmpeg::FFmpegProcess;
use crate::recording::pipeline;
use crate::file_manager;
use log::{info, error, debug, warn};

// 录制管理器：状态机 + FFmpeg 进程调度
pub struct RecordingManager {
    state: RecordingState,
    ffmpeg: Option<FFmpegProcess>,
    mode: Option<RecordingMode>,
    save_dir: String,
    tick_task: Option<tokio::task::JoinHandle<()>>,
    start_time: Option<Instant>,
    accumulated_elapsed: u64,
}

impl RecordingManager {
    pub fn new() -> Self {
        let default_dir = file_manager::get_default_save_dir();
        info!("[RecordingManager] 初始化，默认保存目录: {:?}", default_dir);
        Self {
            state: RecordingState::Idle,
            ffmpeg: None,
            mode: None,
            save_dir: default_dir.to_string_lossy().to_string(),
            tick_task: None,
            start_time: None,
            accumulated_elapsed: 0,
        }
    }

    pub fn state(&self) -> &RecordingState {
        &self.state
    }

    pub fn save_dir(&self) -> &str {
        &self.save_dir
    }

    pub fn set_save_dir(&mut self, path: String) {
        info!("[RecordingManager] 设置保存目录: {}", path);
        self.save_dir = path;
    }

    /// 开始录制
    pub async fn start(
        &mut self,
        app: &AppHandle,
        options: RecordingOptions,
    ) -> Result<(), String> {
        info!("[RecordingManager] 开始录制请求，模式: {:?}, 音频设备: {:?}, 视频设备: {:?}", 
            options.mode, options.audio_device, options.video_device);
        
        // 前置检查：状态必须是 Idle
        if self.state != RecordingState::Idle {
            let err_msg = format!("当前状态无法开始录制: {:?}", self.state);
            error!("[RecordingManager] {}", err_msg);
            return Err(err_msg);
        }

        // 确保保存目录存在
        let save_path = std::path::PathBuf::from(&self.save_dir);
        debug!("[RecordingManager] 检查保存目录: {:?}", save_path);
        file_manager::ensure_save_dir(&save_path)?;

        // 生成输出文件路径
        let output = options.mode.output_path(&save_path);
        info!("[RecordingManager] 输出文件路径: {:?}", output);

        // 构建 FFmpeg 参数
        debug!("[RecordingManager] 构建 FFmpeg 参数...");
        let args = pipeline::build_args(
            &options.mode,
            options.audio_device.as_deref(),
            options.video_device.as_deref(),
            &output,
        )?;
        info!("[RecordingManager] FFmpeg 参数构建完成，共 {} 个参数", args.len());

        // 创建并启动 FFmpeg 进程
        let mut ffmpeg = FFmpegProcess::new(output);
        ffmpeg.spawn(args).await?;

        self.ffmpeg = Some(ffmpeg);
        self.mode = Some(options.mode.clone());
        self.state = RecordingState::Recording;
        self.start_time = Some(Instant::now());
        self.accumulated_elapsed = 0;

        // 启动 tick 定时任务，每秒通知前端更新计时器
        self.start_tick_task(app);

        // 通知前端状态变更
        info!("[RecordingManager] 录制已开始，状态: Recording");
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "recording"
        }));

        Ok(())
    }

    /// 暂停录制
    pub async fn pause(&mut self, app: &AppHandle) -> Result<(), String> {
        info!("[RecordingManager] 暂停录制请求，当前状态: {:?}", self.state);
        
        if self.state != RecordingState::Recording {
            let err_msg = "当前状态无法暂停".to_string();
            error!("[RecordingManager] {} (当前状态: {:?})", err_msg, self.state);
            return Err(err_msg);
        }

        if let Some(ref ffmpeg) = self.ffmpeg {
            ffmpeg.pause().await?;
        }

        // 停止 tick 任务，保存已累计时间
        self.stop_tick_task();

        self.state = RecordingState::Paused;
        info!("[RecordingManager] 录制已暂停");
        
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "paused"
        }));

        Ok(())
    }

    /// 恢复录制
    pub async fn resume(&mut self, app: &AppHandle) -> Result<(), String> {
        info!("[RecordingManager] 恢复录制请求，当前状态: {:?}", self.state);
        
        if self.state != RecordingState::Paused {
            let err_msg = "当前状态无法恢复".to_string();
            error!("[RecordingManager] {} (当前状态: {:?})", err_msg, self.state);
            return Err(err_msg);
        }

        if let Some(ref ffmpeg) = self.ffmpeg {
            ffmpeg.resume().await?;
        }

        // 重新启动 tick 任务，从累计值继续
        self.start_time = Some(Instant::now());
        self.start_tick_task(app);

        self.state = RecordingState::Recording;
        info!("[RecordingManager] 录制已恢复");
        
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "recording"
        }));

        Ok(())
    }

    /// 停止录制
    pub async fn stop(&mut self, app: &AppHandle) -> Result<RecordingResult, String> {
        info!("[RecordingManager] 停止录制请求，当前状态: {:?}", self.state);
        
        if self.state != RecordingState::Recording && self.state != RecordingState::Paused {
            let err_msg = "当前状态无法停止".to_string();
            error!("[RecordingManager] {} (当前状态: {:?})", err_msg, self.state);
            return Err(err_msg);
        }

        self.state = RecordingState::Saving;
        info!("[RecordingManager] 状态变更为: Saving");
        
        let _ = app.emit("recording:state_changed", serde_json::json!({
            "state": "saving"
        }));

        // 停止 tick 任务并重置计时
        self.stop_tick_task();

        // 停止 FFmpeg 进程
        if let Some(mut ffmpeg) = self.ffmpeg.take() {
            info!("[RecordingManager] 正在停止 FFmpeg 进程...");
            ffmpeg.stop().await?;
            
            let output_path = ffmpeg.output_path().clone();
            let filename = output_path
                .file_name()
                .map(|f| f.to_string_lossy().to_string())
                .unwrap_or_default();
            
            info!("[RecordingManager] 录制文件: {:?}", output_path);
            
            let size = file_manager::get_file_size(&output_path)?;
            info!("[RecordingManager] 文件大小: {} bytes ({:.2} MB)", 
                size, size as f64 / 1024.0 / 1024.0);

            let result = RecordingResult {
                path: output_path.to_string_lossy().to_string(),
                filename: filename.clone(),
                size_bytes: size,
            };

            self.state = RecordingState::Idle;
            self.mode = None;

            info!("[RecordingManager] 录制完成，状态重置为: Idle");
            
            // 通知前端
            let _ = app.emit("recording:saved", &result);
            let _ = app.emit("recording:state_changed", serde_json::json!({
                "state": "idle"
            }));

            return Ok(result);
        }

        self.state = RecordingState::Idle;
        warn!("[RecordingManager] 没有正在运行的录制进程");
        Err("没有正在运行的录制进程".to_string())
    }

    /// 启动 tick 定时任务
    fn start_tick_task(&mut self, app: &AppHandle) {
        let app_clone = app.clone();
        let already_elapsed = self.accumulated_elapsed;
        
        debug!("[RecordingManager] 启动 tick 任务，已累积时间: {}s", already_elapsed);

        let tick_handle = tokio::spawn(async move {
            let mut interval = tokio::time::interval(std::time::Duration::from_secs(1));
            let mut additional: u64 = 0;
            loop {
                interval.tick().await;
                additional += 1;
                let total = already_elapsed + additional;
                let _ = app_clone.emit("recording:tick", serde_json::json!({
                    "elapsed": total
                }));
            }
        });
        self.tick_task = Some(tick_handle);
    }

    /// 停止 tick 任务并累计已流逝时间
    fn stop_tick_task(&mut self) {
        if let Some(handle) = self.tick_task.take() {
            debug!("[RecordingManager] 停止 tick 任务");
            handle.abort();
        }
        if let Some(start) = self.start_time.take() {
            let elapsed = start.elapsed().as_secs();
            self.accumulated_elapsed += elapsed;
            info!("[RecordingManager] 本次录制时长: {}s, 累积时长: {}s", elapsed, self.accumulated_elapsed);
        }
    }
}
