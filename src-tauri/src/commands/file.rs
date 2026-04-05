use std::path::Path;
use log::{info, error};

/// 删除文件
#[tauri::command]
pub async fn delete_file(path: String) -> Result<(), String> {
    info!("[Command:delete_file] 删除文件: {}", path);
    
    let path = Path::new(&path);
    if !path.exists() {
        error!("[Command:delete_file] 文件不存在: {:?}", path);
        return Err("文件不存在".to_string());
    }
    
    std::fs::remove_file(path).map_err(|e| {
        error!("[Command:delete_file] 删除文件失败: {}", e);
        format!("删除文件失败: {}", e)
    })?;
    
    info!("[Command:delete_file] 文件删除成功");
    Ok(())
}

/// 重命名文件
#[tauri::command]
pub async fn rename_file(path: String, new_name: String) -> Result<String, String> {
    info!("[Command:rename_file] 重命名文件: {} -> {}", path, new_name);
    
    let old_path = Path::new(&path);
    if !old_path.exists() {
        error!("[Command:rename_file] 文件不存在: {:?}", old_path);
        return Err("文件不存在".to_string());
    }
    
    let parent = old_path.parent()
        .ok_or_else(|| "无法获取父目录".to_string())?;
    let new_path = parent.join(&new_name);
    
    if new_path.exists() {
        error!("[Command:rename_file] 目标文件已存在: {:?}", new_path);
        return Err("目标文件已存在".to_string());
    }
    
    std::fs::rename(old_path, &new_path).map_err(|e| {
        error!("[Command:rename_file] 重命名文件失败: {}", e);
        format!("重命名文件失败: {}", e)
    })?;
    
    let new_path_str = new_path.to_string_lossy().to_string();
    info!("[Command:rename_file] 文件重命名成功: {}", new_path_str);
    Ok(new_path_str)
}
