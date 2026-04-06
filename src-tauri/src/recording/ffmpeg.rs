use std::fs::OpenOptions;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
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

    /// 启动 FFmpeg 子进程
    pub fn spawn(&mut self, args: Vec<String>) -> Result<(), String> {
        if args.is_empty() {
            return Err("FFmpeg 参数为空".to_string());
        }

        info!("[FFmpeg] 启动命令: {}", args.join(" "));
        debug!("[FFmpeg] 输出路径: {:?}", self.output_path);

        // FFmpeg 日志文件路径（与系统日志同目录，命名格式：YYYYMMDD.ffmpeg.log）
        let today = chrono::Local::now().format("%Y%m%d").to_string();
        let log_dir = self.output_path.parent()
            .and_then(|p| p.parent())
            .map(|p| p.join(".log"))
            .unwrap_or_else(|| PathBuf::from(".log"));
        let ffmpeg_log = log_dir.join(format!("{}.ffmpeg.log", today));

        // 确保日志目录存在
        std::fs::create_dir_all(&log_dir).ok();

        // 以追加模式打开日志文件
        let mut ffmpeg_log_file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&ffmpeg_log)
            .map_err(|e| format!("创建 FFmpeg 日志文件失败: {}", e))?;

        // 写入录制分隔信息
        let now = chrono::Local::now().format("%Y-%m-%d %H:%M:%S");
        use std::io::Write;
        writeln!(ffmpeg_log_file, "\n[{}] ========================================", now).ok();
        writeln!(ffmpeg_log_file, "[{}] 录制开始", now).ok();
        writeln!(ffmpeg_log_file, "[{}] 输出文件: {}", now, self.output_path.display()).ok();
        writeln!(ffmpeg_log_file, "[{}] 命令: {}", now, args.join(" ")).ok();
        writeln!(ffmpeg_log_file, "[{}] ========================================\n", now).ok();

        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;

            // Windows: 使用 raw_arg 直接构建命令行，确保引号正确
            let mut cmd = Command::new(&args[0]);

            // 为每个参数使用 raw_arg，对包含空格的参数手动添加引号
            for arg in &args[1..] {
                if arg.contains(' ') || arg.contains('"') {
                    cmd.raw_arg(&format!("\"{}\"", arg));
                } else {
                    cmd.raw_arg(arg);
                }
            }

            cmd.stdin(Stdio::piped())
                .stdout(Stdio::null())
                .stderr(Stdio::from(ffmpeg_log_file))
                .creation_flags(CREATE_NO_WINDOW);

            let child = cmd.spawn().map_err(|e| {
                error!("[FFmpeg] 启动失败: {}", e);
                format!("启动 FFmpeg 失败: {}", e)
            })?;

            info!("[FFmpeg] 进程已启动，PID: {:?}", child.id());
            info!("[FFmpeg] 日志文件: {:?}", ffmpeg_log);
            self.process = Some(child);
            Ok(())
        }

        #[cfg(not(windows))]
        {
            let mut cmd = Command::new(&args[0]);
            cmd.args(&args[1..])
                .stdin(Stdio::piped())
                .stdout(Stdio::null())
                .stderr(Stdio::from(ffmpeg_log_file));

            let child = cmd.spawn().map_err(|e| {
                error!("[FFmpeg] 启动失败: {}", e);
                format!("启动 FFmpeg 失败: {}", e)
            })?;

            info!("[FFmpeg] 进程已启动，PID: {:?}", child.id());
            info!("[FFmpeg] 日志文件: {:?}", ffmpeg_log);
            self.process = Some(child);
            Ok(())
        }
    }

    /// TODO(human): 实现 Windows 平台的暂停功能
    pub async fn pause(&self) -> Result<(), String> {
        warn!("[FFmpeg] 暂停功能尚未实现");
        Ok(())
    }

    /// TODO(human): 实现 Windows 平台的恢复功能
    pub async fn resume(&self) -> Result<(), String> {
        warn!("[FFmpeg] 恢复功能尚未实现");
        Ok(())
    }

    /// 停止 FFmpeg 进程（发送 'q' 优雅退出）
    pub fn stop(&mut self) -> Result<(), String> {
        if let Some(mut child) = self.process.take() {
            info!("[FFmpeg] 正在停止进程...");

            // 尝试通过 stdin 发送 'q' 让 FFmpeg 优雅退出
            if let Some(mut stdin) = child.stdin.take() {
                use std::io::Write;
                if let Err(e) = stdin.write_all(b"q") {
                    warn!("[FFmpeg] 发送退出信号失败: {}", e);
                } else {
                    info!("[FFmpeg] 已发送退出信号 'q'");
                }
            }

            // 等待 FFmpeg 优雅退出（最多等待 3 秒）
            let start = std::time::Instant::now();
            let timeout = std::time::Duration::from_secs(3);

            loop {
                match child.try_wait() {
                    Ok(Some(status)) => {
                        info!("[FFmpeg] 进程已退出，状态码: {:?}", status.code());
                        return Ok(());
                    }
                    Ok(None) => {
                        if start.elapsed() > timeout {
                            warn!("[FFmpeg] 优雅退出超时，强制终止");
                            break;
                        }
                        std::thread::sleep(std::time::Duration::from_millis(100));
                    }
                    Err(e) => {
                        error!("[FFmpeg] 检查进程状态失败: {}", e);
                        break;
                    }
                }
            }

            // 强制终止
            if let Err(e) = child.kill() {
                error!("[FFmpeg] 强制终止进程失败: {}", e);
            }

            match child.wait() {
                Ok(status) => {
                    info!("[FFmpeg] 进程已退出，状态码: {:?}", status.code());
                }
                Err(e) => {
                    error!("[FFmpeg] 等待进程退出失败: {}", e);
                    return Err(format!("等待 FFmpeg 退出失败: {}", e));
                }
            }
        }
        Ok(())
    }

    /// 检查进程是否在运行
    pub fn is_running(&self) -> bool {
        self.process.is_some()
    }
}
