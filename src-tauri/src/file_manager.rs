use std::path::{Path, PathBuf};
use std::fs;

// 获取默认保存路径： %USERPROFILE%\Videos\RecLite\
pub fn get_default_save_dir() -> PathBuf {
    let user_profile = std::env::var("USERPROFILE").unwrap_or_else(|_| "C:\\".to_string());
    PathBuf::from(user_profile)
        .join("Videos")
        .join("RecLite")
}

// 确保保存目录存在
pub fn ensure_save_dir(path: &Path) -> Result<(), String> {
    if !path.exists() {
        fs::create_dir_all(path).map_err(|e| format!("创建目录失败: {}", e))?;
    }
    // 检查可写性
    let test_file = path.join(".reclite_test");
    if let Err(e) = fs::write(&test_file, b"test") {
        return Err(format!("目录不可写: {}", e));
    }
    let _ = fs::remove_file(&test_file);
    Ok(())
}

// 检查磁盘可用空间（MB）
pub fn check_disk_space(path: &Path) -> Result<u64, String> {
    // Windows 上使用 fs::metadata 获取可用空间有限制
    // 简单实现：尝试获取根目录的可用空间
    let root = path.ancestors().last().unwrap_or(Path::new("C:\\"));
    // 使用 std::fs::metadata 的方式在 Windows 上无法直接获取磁盘空间
    // 这里返回一个较大的值作为占位，后续可通过 windows-sys crate 精确获取
    let _ = root;
    Ok(1024) // 占位：1GB 可用
}

// 获取文件大小
pub fn get_file_size(path: &Path) -> Result<u64, String> {
    let metadata = fs::metadata(path).map_err(|e| format!("获取文件信息失败: {}", e))?;
    Ok(metadata.len())
}

// 移动文件到指定目录（处理跨盘符情况）
pub fn move_file(src: &Path, dest_dir: &Path) -> Result<PathBuf, String> {
    if !src.exists() {
        return Err(format!("源文件不存在: {}", src.display()));
    }

    // 确保目标目录存在
    fs::create_dir_all(dest_dir).map_err(|e| format!("创建目标目录失败: {}", e))?;

    let filename = src.file_name().ok_or("无法获取文件名")?;
    let dest_path = dest_dir.join(filename);

    // 同盘符直接 rename，跨盘符则 copy + delete
    if let Err(e) = fs::rename(src, &dest_path) {
        // rename 失败（通常是跨盘符），使用 copy + remove
        fs::copy(src, &dest_path).map_err(|e2| format!("复制文件失败: {} (rename 也失败: {})", e2, e))?;
        fs::remove_file(src).map_err(|e2| format!("删除源文件失败: {}", e2))?;
    }

    Ok(dest_path)
}
