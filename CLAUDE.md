# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

RecLite — 轻量级 Windows 录屏/录音桌面应用。Tauri v2 + React 18 + TailwindCSS + Zustand，使用 FFmpeg CLI 子进程作为录制编码引擎。

产品需求和技术设计文档在 `docs/` 目录。

## Development Commands

```bash
# 开发（启动 Vite + Tauri 窗口）
pnpm tauri dev

# 前端构建
pnpm build

# Rust 编译检查
cd src-tauri && cargo check

# 生产构建
pnpm tauri build
```

注意：系统 npm 配置了 `omit=dev`，开发依赖需要 `npm install --include=dev` 或直接用 pnpm。

## Architecture

前后端通过 Tauri IPC 通信，架构分三层：

```
UI Layer (React + Zustand)
    ↕ Hooks (useRecording / useDevices / useCameraPreview)
IPC Layer (Tauri Commands ↓ / Events ↑)
    ↕
Business Layer (Rust: RecordingManager → FFmpegProcess → pipeline)
```

**前端**：组件从 Zustand Store 订阅状态，Hooks 封装 IPC 调用。Store 是前端的单一事实来源，组件之间不直接通信。

**后端**：`RecordingManager`（状态机）是核心调度器，通过 `tokio::sync::Mutex` 注册为 Tauri 托管状态。`FFmpegProcess` 封装子进程生命周期，`pipeline` 模块为 6 种录制模式构建 FFmpeg 命令行参数。

### 6 Recording Modes

| Mode | FFmpeg Input | Output |
|------|-------------|--------|
| audio-only | dshow audio | .aac |
| screen-only | gdigrab desktop | .mp4 |
| camera-only | dshow video | .mp4 |
| screen-audio | gdigrab + dshow audio | .mp4 |
| camera-audio | dshow video + dshow audio | .mp4 |
| screen-camera-audio | gdigrab + dshow video + dshow audio (overlay filter) | .mp4 |

### IPC Interface

**Commands** (前端 → 后端)：`start_recording`, `pause_recording`, `resume_recording`, `stop_recording`, `get_save_path`, `set_save_path`, `list_audio_devices`, `list_video_devices`

**Events** (后端 → 前端)：`recording:state_changed`, `recording:tick`, `recording:saved`, `recording:error`

### Recording State Machine

```
Idle → Recording → Paused → Recording (循环)
                    ↓            ↓
                  Saving → Idle
```

## Key Files

| File | Role |
|------|------|
| `src/types/index.ts` | 前端类型定义 + MODE_CONFIG 映射表 |
| `src/stores/recordingStore.ts` | 全局录制状态（模式/设备/计时器） |
| `src/hooks/useRecording.ts` | 录制操作 + 后端事件监听 |
| `src-tauri/src/recording/manager.rs` | RecordingManager 状态机 |
| `src-tauri/src/recording/pipeline.rs` | 6 种模式 FFmpeg 参数构建 |
| `src-tauri/src/recording/ffmpeg.rs` | FFmpeg 子进程封装 |
| `src-tauri/src/commands/recording.rs` | Tauri Commands 入口 |
| `src-tauri/src/lib.rs` | 插件/Command/State 注册中心 |

## Important Patterns

- **Zustand 细粒度订阅**：用 `useStore(s => s.field)` 而非解构整个 store，避免不必要的重渲染
- **tokio::sync::Mutex**：后端必须用 tokio Mutex（非 std Mutex），因为 MutexGuard 需要跨 `.await` 且实现 `Send`
- **serde 命名约定**：Rust 枚举用 `#[serde(rename_all = "kebab-case")]` 与前端字符串字面量对应（如 `AudioOnly` → `"audio-only"`）
- **Windows 子进程**：使用 `CREATE_NO_WINDOW`（`0x00000008`）flag 防止 FFmpeg 弹出控制台窗口
- **Vite dev server**：绑定 `127.0.0.1`（非 `localhost`），避免 Windows IPv4/IPv6 解析歧义导致 Tauri 连接失败

## Known TODOs

- `ffmpeg.rs` 中 Windows 暂停/恢复：需要 `SuspendThread`/`ResumeThread` Windows API（当前为占位实现）
