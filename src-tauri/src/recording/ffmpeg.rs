use std::path::PathBuf;
use std::os::windows::process::CommandExt;
use tokio::process::{Child, Command};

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
    pub async fn spawn(&mut self, args: Vec<String>) -> Result<(), String> {
        if args.is_empty() {
            return Err("FFmpeg 参数为空".to_string());
        }

        let child = Command::new(&args[0])
            .args(&args[1..])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("启动 FFmpeg 失败: {}", e))?;

        self.process = Some(child);
        Ok(())
    }

    /// TODO(human): 实现 Windows 平台的暂停功能
    /// 提示：需要通过 Windows API SuspendThread 挂起子进程的所有线程
    pub async fn pause(&self) -> Result<(), String> {
        let _ = &self.process;
        Ok(())
    }

    /// TODO(human): 实现 Windows 平台的恢复功能
    /// 提示：需要通过 Windows API ResumeThread 恢复子进程的所有线程
    pub async fn resume(&self) -> Result<(), String> {
        let _ = &self.process;
        Ok(())
    }

    /// 停止 FFmpeg 进程（发送终止信号后等待退出）
    pub async fn stop(&mut self) -> Result<(), String> {
        if let Some(ref mut child) = self.process {
            child.kill().await.map_err(|e| format!("终止 FFmpeg 失败: {}", e))?;
            child.wait().await.map_err(|e| format!("等待 FFmpeg 退出失败: {}", e))?;
        }
        self.process = None;
        Ok(())
    }

    /// 检查进程是否在运行
    pub fn is_running(&self) -> bool {
        self.process.is_some()
    }
}
