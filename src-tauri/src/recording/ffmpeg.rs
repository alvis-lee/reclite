use std::path::PathBuf;
use std::os::windows::process::CommandExt;
use tokio::process::{Child, Command};
use tokio::io::{AsyncBufReadExt, BufReader};
use log::{info, error, debug, warn};

const CREATE_NO_WINDOW: u32 = 0x00000008;

// FFmpeg 子进程封装
pub struct FFmpegProcess {
    process: Option<Child>,
    output_path: PathBuf,
}

impl FFmpegProcess {
    pub fn new(output_path: PathBuf) -> Self {
        Self {
            process: None,
            output_path,
        }
    }

    pub fn output_path(&self) -> &PathBuf {
        &self.output_path
    }

    /// 启动 FFmpeg 子进程，并捕获日志输出
    pub async fn spawn(&mut self, args: Vec<String>) -> Result<(), String> {
        if args.is_empty() {
            return Err("FFmpeg 参数为空".to_string());
        }

        info!("[FFmpeg] 启动命令: {}", args.join(" "));
        debug!("[FFmpeg] 输出路径: {:?}", self.output_path);

        let mut child = Command::new(&args[0])
            .args(&args[1..])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .spawn()
            .map_err(|e| {
                error!("[FFmpeg] 启动失败: {}", e);
                format!("启动 FFmpeg 失败: {}", e)
            })?;

        // 启动日志捕获任务
        if let Some(stdout) = child.stdout.take() {
            tokio::spawn(async move {
                let reader = BufReader::new(stdout);
                let mut lines = reader.lines();
                while let Ok(Some(line)) = lines.next_line().await {
                    if !line.trim().is_empty() {
                        debug!("[FFmpeg stdout] {}", line);
                    }
                }
            });
        }

        if let Some(stderr) = child.stderr.take() {
            tokio::spawn(async move {
                let reader = BufReader::new(stderr);
                let mut lines = reader.lines();
                while let Ok(Some(line)) = lines.next_line().await {
                    let line = line.trim();
                    if line.is_empty() {
                        continue;
                    }
                    // FFmpeg 的进度信息输出到 stderr，但只在关键信息时记录
                    if line.contains("frame=") || line.contains("size=") || line.contains("time=") {
                        // 进度信息太频繁，完全跳过不记录
                        continue;
                    } else if line.contains("Error") || line.contains("error") || line.contains("failed") {
                        error!("[FFmpeg stderr] {}", line);
                    } else if line.starts_with("Input") || line.starts_with("Output") || line.starts_with("Stream") {
                        // 只记录重要的流信息
                        info!("[FFmpeg stderr] {}", line);
                    }
                    // 其他信息忽略，避免日志刷屏
                }
            });
        }

        info!("[FFmpeg] 进程已启动，PID: {:?}", child.id());
        self.process = Some(child);
        Ok(())
    }

    /// TODO(human): 实现 Windows 平台的暂停功能
    /// 提示：需要通过 Windows API SuspendThread 挂起子进程的所有线程
    pub async fn pause(&self) -> Result<(), String> {
        let _ = &self.process;
        warn!("[FFmpeg] 暂停功能尚未实现");
        Ok(())
    }

    /// TODO(human): 实现 Windows 平台的恢复功能
    /// 提示：需要通过 Windows API ResumeThread 恢复子进程的所有线程
    pub async fn resume(&self) -> Result<(), String> {
        let _ = &self.process;
        warn!("[FFmpeg] 恢复功能尚未实现");
        Ok(())
    }

    /// 停止 FFmpeg 进程（发送终止信号后等待退出）
    pub async fn stop(&mut self) -> Result<(), String> {
        if let Some(ref mut child) = self.process {
            info!("[FFmpeg] 正在终止进程...");
            child.kill().await.map_err(|e| {
                error!("[FFmpeg] 终止进程失败: {}", e);
                format!("终止 FFmpeg 失败: {}", e)
            })?;

            let status = child.wait().await.map_err(|e| {
                error!("[FFmpeg] 等待进程退出失败: {}", e);
                format!("等待 FFmpeg 退出失败: {}", e)
            })?;

            info!("[FFmpeg] 进程已退出，状态码: {:?}", status.code());
        }
        self.process = None;
        Ok(())
    }

    /// 检查进程是否在运行
    pub fn is_running(&self) -> bool {
        self.process.is_some()
    }
}
