use std::path::Path;
use super::types::RecordingMode;
use log::{info, debug};

// FFmpeg 可执行文件名
const FFMPEG: &str = "ffmpeg";

/// 根据录制模式构建完整的 FFmpeg 命令行参数
pub fn build_args(
    mode: &RecordingMode,
    audio_device: Option<&str>,
    video_device: Option<&str>,
    output: &Path,
) -> Result<Vec<String>, String> {
    info!("[Pipeline] 构建 FFmpeg 参数，模式: {:?}, 音频设备: {:?}, 视频设备: {:?}",
        mode, audio_device, video_device);

    let args = match mode {
        RecordingMode::AudioOnly => build_audio_only(audio_device, output),
        RecordingMode::ScreenOnly => build_screen_only(output),
        RecordingMode::CameraOnly => build_camera_only(video_device, output),
        RecordingMode::ScreenAudio => build_screen_audio(audio_device, output),
        RecordingMode::CameraAudio => build_camera_audio(video_device, audio_device, output),
        RecordingMode::ScreenCameraAudio => {
            build_pip(video_device, audio_device, output)
        }
    }?;

    debug!("[Pipeline] 构建完成: {}", args.join(" "));
    Ok(args)
}

// 仅录音：dshow 麦克风 → MP3 编码 → .mp3 文件
fn build_audio_only(audio_device: Option<&str>, output: &Path) -> Result<Vec<String>, String> {
    let device = audio_device.ok_or("未指定麦克风设备")?;
    info!("[Pipeline] 仅录音模式，设备: {}", device);

    let args = vec![
        FFMPEG.to_string(),
        "-f".to_string(),
        "dshow".to_string(),
        "-i".to_string(),
        format!("audio={}", device),
        "-c:a".to_string(),
        "libmp3lame".to_string(),
        "-q:a".to_string(),
        "4".to_string(),
        "-y".to_string(),
        output.to_string_lossy().to_string(),
    ];

    debug!("[Pipeline] 仅录音参数: {:?}", args);
    Ok(args)
}

// 仅录屏：gdigrab 屏幕捕获 → H.264 编码 → .mp4 文件
fn build_screen_only(output: &Path) -> Result<Vec<String>, String> {
    info!("[Pipeline] 仅录屏模式");

    let args = vec![
        FFMPEG.to_string(),
        "-f".to_string(),
        "gdigrab".to_string(),
        "-framerate".to_string(),
        "30".to_string(),
        "-i".to_string(),
        "desktop".to_string(),
        "-c:v".to_string(),
        "libx264".to_string(),
        "-preset".to_string(),
        "ultrafast".to_string(),
        "-pix_fmt".to_string(),
        "yuv420p".to_string(),
        "-movflags".to_string(),
        "+faststart".to_string(),
        "-y".to_string(),
        output.to_string_lossy().to_string(),
    ];

    debug!("[Pipeline] 仅录屏参数: {:?}", args);
    Ok(args)
}

// 仅摄像头：dshow 摄像头 → H.264 编码 → .mp4 文件
fn build_camera_only(video_device: Option<&str>, output: &Path) -> Result<Vec<String>, String> {
    let device = video_device.ok_or("未指定摄像头设备")?;
    info!("[Pipeline] 仅摄像头模式，设备: {}", device);

    let args = vec![
        FFMPEG.to_string(),
        "-f".to_string(),
        "dshow".to_string(),
        "-video_size".to_string(),
        "1280x720".to_string(),
        "-framerate".to_string(),
        "30".to_string(),
        "-pixel_format".to_string(),
        "yuyv422".to_string(),
        "-rtbufsize".to_string(),
        "100M".to_string(),
        "-i".to_string(),
        format!("video={}", device),
        "-c:v".to_string(),
        "libx264".to_string(),
        "-preset".to_string(),
        "ultrafast".to_string(),
        "-pix_fmt".to_string(),
        "yuv420p".to_string(),
        "-movflags".to_string(),
        "+faststart".to_string(),
        "-y".to_string(),
        output.to_string_lossy().to_string(),
    ];

    debug!("[Pipeline] 仅摄像头参数: {:?}", args);
    Ok(args)
}

// 录屏 + 录音：gdigrab 屏幕 + dshow 麦克风 → H.264+AAC → .mp4
fn build_screen_audio(audio_device: Option<&str>, output: &Path) -> Result<Vec<String>, String> {
    let audio = audio_device.ok_or("未指定麦克风设备")?;
    info!("[Pipeline] 录屏+录音模式，音频设备: {}", audio);

    let args = vec![
        FFMPEG.to_string(),
        "-f".to_string(),
        "gdigrab".to_string(),
        "-framerate".to_string(),
        "30".to_string(),
        "-i".to_string(),
        "desktop".to_string(),
        "-f".to_string(),
        "dshow".to_string(),
        "-i".to_string(),
        format!("audio={}", audio),
        "-c:v".to_string(),
        "libx264".to_string(),
        "-preset".to_string(),
        "ultrafast".to_string(),
        "-pix_fmt".to_string(),
        "yuv420p".to_string(),
        "-movflags".to_string(),
        "+faststart".to_string(),
        "-c:a".to_string(),
        "aac".to_string(),
        "-y".to_string(),
        output.to_string_lossy().to_string(),
    ];

    debug!("[Pipeline] 录屏+录音参数: {:?}", args);
    Ok(args)
}

// 摄像头 + 录音：dshow 摄像头 + dshow 麦克风 → H.264+AAC → .mp4
fn build_camera_audio(
    video_device: Option<&str>,
    audio_device: Option<&str>,
    output: &Path,
) -> Result<Vec<String>, String> {
    let video = video_device.ok_or("未指定摄像头设备")?;
    let audio = audio_device.ok_or("未指定麦克风设备")?;
    info!("[Pipeline] 摄像头+录音模式，视频设备: {}, 音频设备: {}", video, audio);

    let args = vec![
        FFMPEG.to_string(),
        "-f".to_string(),
        "dshow".to_string(),
        "-framerate".to_string(),
        "30".to_string(),
        "-i".to_string(),
        format!("video={}", video),
        "-f".to_string(),
        "dshow".to_string(),
        "-i".to_string(),
        format!("audio={}", audio),
        "-c:v".to_string(),
        "libx264".to_string(),
        "-preset".to_string(),
        "ultrafast".to_string(),
        "-pix_fmt".to_string(),
        "yuv420p".to_string(),
        "-movflags".to_string(),
        "+faststart".to_string(),
        "-c:a".to_string(),
        "aac".to_string(),
        "-y".to_string(),
        output.to_string_lossy().to_string(),
    ];

    debug!("[Pipeline] 摄像头+录音参数: {:?}", args);
    Ok(args)
}

// 录屏 + 摄像头(PIP) + 录音：使用 overlay 滤镜合成画面
fn build_pip(
    video_device: Option<&str>,
    audio_device: Option<&str>,
    output: &Path,
) -> Result<Vec<String>, String> {
    let camera = video_device.ok_or("未指定摄像头设备")?;
    let audio = audio_device.ok_or("未指定麦克风设备")?;
    info!("[Pipeline] PIP模式(录屏+摄像头+录音)，摄像头: {}, 音频: {}", camera, audio);

    // overlay 滤镜：摄像头画面缩放至 20%，叠加在屏幕画面右下角
    let filter = format!(
        "[1:v]scale=iw*0.2:-1[cam];[0:v][cam]overlay=W-w-10:H-h-10"
    );

    let args = vec![
        FFMPEG.to_string(),
        "-f".to_string(),
        "gdigrab".to_string(),
        "-framerate".to_string(),
        "30".to_string(),
        "-i".to_string(),
        "desktop".to_string(),
        "-f".to_string(),
        "dshow".to_string(),
        "-framerate".to_string(),
        "30".to_string(),
        "-i".to_string(),
        format!("video={}", camera),
        "-f".to_string(),
        "dshow".to_string(),
        "-i".to_string(),
        format!("audio={}", audio),
        "-filter_complex".to_string(),
        filter,
        "-c:v".to_string(),
        "libx264".to_string(),
        "-preset".to_string(),
        "ultrafast".to_string(),
        "-pix_fmt".to_string(),
        "yuv420p".to_string(),
        "-movflags".to_string(),
        "+faststart".to_string(),
        "-c:a".to_string(),
        "aac".to_string(),
        "-y".to_string(),
        output.to_string_lossy().to_string(),
    ];

    debug!("[Pipeline] PIP模式参数: {:?}", args);
    Ok(args)
}
