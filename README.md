# RecLite

轻量级 Windows 录屏/录音桌面应用。

## 功能特性

- **6 种录制模式**：仅录音、仅录屏、仅摄像头、录屏+录音、摄像头+录音、录屏+摄像头+录音（画中画）
- **轻量设计**：安装包 < 20MB，内存占用 < 150MB
- **简洁界面**：单页操作，无需学习成本
- **实时预览**：摄像头画面预览、音量电平指示
- **设备管理**：自动枚举并记忆麦克风/摄像头设备
- **系统托盘**：最小化到托盘，后台录制

## 录制模式

| 模式 | 屏幕画面 | 摄像头画面 | 麦克风音频 | 输出格式 |
|------|----------|------------|------------|----------|
| 仅录音 | - | - | ✔ | AAC |
| 仅录屏 | ✔ | - | - | MP4 |
| 仅摄像头 | - | ✔ | - | MP4 |
| 录屏+录音 | ✔ | - | ✔ | MP4 |
| 摄像头+录音 | - | ✔ | ✔ | MP4 |
| 录屏+摄像头+录音 | ✔ | PIP 小窗 | ✔ | MP4 |

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | React 18 + TypeScript |
| 样式方案 | TailwindCSS v4 |
| 状态管理 | Zustand |
| 桌面框架 | Tauri v2 |
| 后端语言 | Rust |
| 录制引擎 | FFmpeg CLI (子进程) |

## 系统要求

- Windows 10/11
- FFmpeg（需已安装并配置环境变量，或打包到应用中）

## 安装

### 从发布包安装

下载最新的安装包（`.msi` 或 `.exe`）并运行。

### 从源码构建

```bash
# 克隆仓库
git clone https://github.com/your-username/reclite.git
cd reclite

# 安装依赖（推荐使用 pnpm）
pnpm install

# 开发模式
pnpm tauri dev

# 生产构建
pnpm tauri build
```

## 开发指南

### 常用命令

```bash
# 启动开发服务器（Vite + Tauri 窗口）
pnpm tauri dev

# 前端构建
pnpm build:web

# Rust 编译检查
cd src-tauri && cargo check

# 生产构建
pnpm tauri build
```

### 项目结构

```
reclite/
├── src/                      # 前端源码
│   ├── components/           # React 组件
│   │   ├── Controls.tsx      # 录制控制按钮
│   │   ├── DeviceSelector.tsx# 设备选择下拉框
│   │   ├── MediaPlayer.tsx   # 媒体播放器
│   │   ├── ModeTabs.tsx      # 模式切换标签页
│   │   ├── Preview.tsx       # 预览区域
│   │   ├── RecordingList.tsx # 录制文件列表
│   │   ├── Settings.tsx      # 设置面板
│   │   └── Timer.tsx         # 计时器
│   ├── hooks/                # React Hooks
│   │   ├── useAudioVisualizer.ts # 音频可视化
│   │   ├── useCameraPreview.ts   # 摄像头预览
│   │   ├── useDevices.ts         # 设备枚举
│   │   ├── useRecording.ts       # 录制操作
│   │   └── useWebMRecording.ts   # WebM 录制
│   ├── stores/               # Zustand 状态管理
│   │   ├── recordingStore.ts # 录制状态
│   │   └── settingsStore.ts  # 设置状态
│   ├── types/                # TypeScript 类型定义
│   └── utils/                # 工具函数
├── src-tauri/                # Rust 后端源码
│   ├── src/
│   │   ├── commands/         # Tauri IPC 命令
│   │   │   ├── config.rs     # 配置相关命令
│   │   │   ├── device.rs     # 设备枚举命令
│   │   │   ├── file.rs       # 文件管理命令
│   │   │   └── recording.rs  # 录制控制命令
│   │   ├── recording/        # 录制核心模块
│   │   │   ├── ffmpeg.rs     # FFmpeg 子进程封装
│   │   │   ├── manager.rs    # 录制状态机
│   │   │   ├── pipeline.rs   # FFmpeg 参数构建
│   │   │   └── types.rs      # 录制类型定义
│   │   ├── config.rs         # 应用配置
│   │   ├── device.rs         # 设备管理
│   │   ├── file_manager.rs   # 文件管理
│   │   ├── lib.rs            # Tauri 插件注册
│   │   ├── main.rs           # 入口
│   │   └── tray.rs           # 系统托盘
│   └── tauri.conf.json       # Tauri 配置
├── docs/                     # 文档
│   ├── RecLite-PRD.md        # 产品需求文档
│   └── RecLite-技术设计.md    # 技术设计文档
└── package.json
```

## 架构设计

```
┌─────────────────────────────────────────────────┐
│                   用户界面                        │
│         React 18 + TailwindCSS + Zustand         │
├─────────────────────────────────────────────────┤
│                 桌面框架 (IPC)                    │
│                    Tauri v2                      │
├──────────────────┬──────────────────────────────┤
│    前端能力       │        Rust 后端能力           │
│                  │                               │
│  摄像头预览       │  屏幕捕获 (gdigrab)           │
│  音量电平         │  音频捕获 (dshow)             │
│  状态管理         │  编码封装 (FFmpeg CLI)        │
│  模式切换         │  文件管理 / 系统托盘           │
└──────────────────┴──────────────────────────────┘
```

### IPC 通信

**Commands（前端 → 后端）**

- `start_recording` - 开始录制
- `pause_recording` - 暂停录制
- `resume_recording` - 恢复录制
- `stop_recording` - 停止录制
- `list_audio_devices` - 枚举音频设备
- `list_video_devices` - 枚举视频设备
- `get_save_path` - 获取保存路径
- `set_save_path` - 设置保存路径

**Events（后端 → 前端）**

- `recording:state_changed` - 录制状态变更
- `recording:tick` - 计时器更新
- `recording:saved` - 文件保存完成
- `recording:error` - 录制错误

### 录制状态机

```
  [Idle] ──开始──▶ [Recording] ──暂停──▶ [Paused]
    ▲                 │                   │
    │                 │停止               │恢复
    │                 ▼                   ▼
    │             [Saving] ◀──停止──── [Paused]
    │                 │
    └─────完成────────┘
```

## 已知问题

- Windows 暂停/恢复录制功能需要使用 `SuspendThread`/`ResumeThread` Windows API，当前为占位实现

## 许可证

MIT License
