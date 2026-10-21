# AGENTS.md

本文件为 ZCode 代理提供本仓库的工作指引。

## 项目概述

RecLite — 轻量级 Windows 录屏/录音桌面应用。前端 React 19 + TypeScript + TailwindCSS v4 + Zustand, 后端 Rust + Tauri v2, 录制编码引擎为 FFmpeg CLI 子进程 (gdigrab 屏幕捕获 / dshow 设备捕获), 仅面向 Windows 平台。

产品需求文档: `docs/RecLite-PRD.md`; 技术设计文档: `docs/RecLite-技术设计.md`。改动录制核心逻辑前先阅读技术设计文档。

## 常用命令

```bash
pnpm tauri dev               # 开发 (Vite + Tauri 窗口)
pnpm build:web               # 前端构建 (vite build, 不含类型检查)
pnpm tauri build             # 生产构建 (完整安装包)
cd src-tauri && cargo check  # Rust 编译检查
pnpm exec tsc                # TypeScript 类型检查 (strict 模式)
```

- 包管理器只允许 pnpm: `package.json` 的 `preinstall` 脚本会拒绝 npm/yarn。
- 仓库未配置测试框架和 linter。

## 架构边界

```
UI (React 组件) → Hooks (封装 IPC) → Tauri Commands ↓ / Events ↑ → Rust 业务层
```

- 前端组件只从 Zustand Store 订阅状态, 组件间不直接通信; 所有 IPC 调用封装在 `src/hooks/`。
- `src/types/index.ts` 是前端类型与 6 种录制模式配置 (`MODE_CONFIG`) 的单一事实来源。
- 后端 `RecordingManager` (`src-tauri/src/recording/manager.rs`) 是录制状态机与调度核心; `pipeline.rs` 负责构建 FFmpeg 命令行参数; `ffmpeg.rs` 管理子进程生命周期。
- 另有一条浏览器 MediaRecorder 录制路径: 前端 `useWebMRecording` 负责采集, 后端 `WebMRecordingManager` (`src-tauri/src/commands/webm_recording.rs`) 负责保存路径与 WebM→MP4 转换。
- `src-tauri/src/lib.rs` 是唯一的注册中心: 新增 Command/托管状态/插件必须在此注册; 当前全部 Commands 以该文件为准。
- 前端日志统一走 `src/utils/logger.ts` (拦截 console 方法转发到 Tauri log 插件写入文件)。

## 关键约定与陷阱

- 后端跨 `.await` 共享的状态必须用 `tokio::sync::Mutex` 而非 std Mutex (MutexGuard 需要跨 `.await` 且实现 `Send`)。
- Rust 枚举用 `#[serde(rename_all = "kebab-case")]` 与前端字符串字面量对应 (如 `AudioOnly` ↔ `"audio-only"`), 两侧改名需同步。
- FFmpeg 子进程在 Windows 下必须加 `CREATE_NO_WINDOW` (0x00000008) flag, 否则录制时会弹出控制台窗口。
- Vite dev server 固定绑定 `127.0.0.1` 而非 `localhost`, 避免 Windows IPv4/IPv6 解析歧义导致 Tauri 窗口连不上 dev server。
- Zustand 订阅使用细粒度选择器 `useStore(s => s.field)`, 不要解构整个 store, 避免无关重渲染。

## 已知问题

- Windows 下暂停/恢复录制为占位实现, 完整实现需要 `SuspendThread`/`ResumeThread` Windows API (`src-tauri/src/recording/ffmpeg.rs`)。
