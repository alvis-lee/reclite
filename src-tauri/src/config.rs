use std::fs;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Default)]
pub struct AppConfig {
    /// 录制文件保存目录，None 时使用系统默认
    pub save_dir: Option<String>,
    /// 日志存储目录，None 时使用系统默认
    pub log_dir: Option<String>,
    /// 每次录制完成后询问保存位置
    #[serde(default)]
    pub ask_save_location: bool,
}

impl AppConfig {
    /// 从 app data 目录读取配置文件，不存在则返回默认值
    pub fn load(app_data_dir: &std::path::Path) -> Self {
        let config_path = app_data_dir.join("config.json");
        if config_path.exists() {
            if let Ok(content) = fs::read_to_string(&config_path) {
                if let Ok(config) = serde_json::from_str::<AppConfig>(&content) {
                    return config;
                }
            }
        }
        Self::default()
    }

    /// 保存配置到 app data 目录
    pub fn save(&self, app_data_dir: &std::path::Path) -> Result<(), String> {
        fs::create_dir_all(app_data_dir)
            .map_err(|e| format!("创建配置目录失败: {}", e))?;
        let config_path = app_data_dir.join("config.json");
        let content = serde_json::to_string_pretty(self)
            .map_err(|e| format!("序列化配置失败: {}", e))?;
        fs::write(&config_path, content)
            .map_err(|e| format!("写入配置文件失败: {}", e))
    }
}
