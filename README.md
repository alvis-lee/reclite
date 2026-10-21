# RecLite

A lightweight screen & audio recording desktop app for Windows.

## Features

- **6 recording modes**: audio only, screen only, camera only, and their combinations with picture-in-picture
- **Lightweight**: installer < 20MB, memory usage < 150MB
- **Simple UI**: everything on a single page, zero learning curve
- **Live preview**: camera preview and real-time audio level meter
- **Device management**: auto-enumerates and remembers your microphone/camera
- **System tray**: close-to-tray background recording, tray menu control, red REC icon with elapsed time while recording
- **Global hotkeys**: control recording from anywhere, even when the window is hidden
- **Notification on save**: system notification when a recording is saved

## Recording Modes

| Mode | Screen | Camera | Microphone | Output |
|------|--------|--------|------------|--------|
| Audio only | - | - | ✔ | MP3 |
| Screen only | ✔ | - | - | MP4 |
| Camera only | - | ✔ | - | MP4 |
| Screen + Audio | ✔ | - | ✔ | MP4 |
| Camera + Audio | - | ✔ | ✔ | MP4 |
| Screen + Camera + Audio | ✔ | PiP window | ✔ | MP4 |

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19 + TypeScript |
| Styling | TailwindCSS v4 |
| State management | Zustand |
| Desktop framework | Tauri v2 |
| Backend | Rust |
| Recording engine | FFmpeg CLI (subprocess) + MediaRecorder (browser capture) |

## Requirements

- Windows 10/11 (x86_64)
- FFmpeg installed and available on `PATH` (or bundled with the app)

## Installation

### From release package

Download the latest installer (`.msi` or `.exe`) and run it.

### Build from source

```bash
# Clone the repository
git clone https://github.com/your-username/reclite.git
cd reclite

# Install dependencies (pnpm only - enforced by preinstall script)
pnpm install

# Development mode (Vite + Tauri window)
pnpm tauri dev

# Production build
pnpm tauri build
```

## Development

### Common commands

```bash
# Start dev server (Vite + Tauri window)
pnpm tauri dev

# Frontend build only (no type checking)
pnpm build:web

# TypeScript type check (strict mode)
pnpm exec tsc

# Rust compile check
cd src-tauri && cargo check

# Production build
pnpm tauri build
```

Note: npm is not supported (the `preinstall` script rejects it). Use pnpm.

### Project structure

```
reclite/
├── src/                      # Frontend source
│   ├── components/           # React components
│   │   ├── Controls.tsx      # Recording control buttons
│   │   ├── DeviceSelector.tsx# Device dropdowns
│   │   ├── MediaPlayer.tsx   # Media player
│   │   ├── ModeTabs.tsx      # Mode tabs
│   │   ├── Preview.tsx       # Preview area (camera/screen/capture)
│   │   ├── RecordingList.tsx # Recording file list
│   │   ├── Settings.tsx      # Settings panel
│   │   └── Timer.tsx         # Elapsed-time timer
│   ├── hooks/                # React hooks
│   │   ├── useAudioVisualizer.ts # Audio visualization
│   │   ├── useCameraPreview.ts   # Camera preview
│   │   ├── useDevices.ts         # Device enumeration
│   │   ├── useRecording.ts       # Recording actions & IPC events
│   │   └── useWebMRecording.ts   # MediaRecorder-based capture
│   ├── stores/               # Zustand stores
│   │   ├── recordingStore.ts # Recording state
│   │   └── settingsStore.ts  # Settings state
│   ├── types/                # TypeScript type definitions
│   └── utils/                # Utilities (logger, etc.)
├── src-tauri/                # Rust backend
│   ├── src/
│   │   ├── commands/         # Tauri IPC commands
│   │   │   ├── config.rs     # Configuration commands
│   │   │   ├── device.rs     # Device enumeration commands
│   │   │   ├── file.rs       # File management commands
│   │   │   ├── recording.rs  # Recording control commands
│   │   │   └── webm_recording.rs # WebM recording commands
│   │   ├── recording/        # Recording core
│   │   │   ├── ffmpeg.rs     # FFmpeg subprocess wrapper
│   │   │   ├── manager.rs    # Recording state machine
│   │   │   ├── pipeline.rs   # FFmpeg argument builder
│   │   │   └── types.rs      # Recording types
│   │   ├── config.rs         # App configuration
│   │   ├── device.rs         # Device management
│   │   ├── file_manager.rs   # File management
│   │   ├── lib.rs            # Plugin/command/state registry
│   │   ├── main.rs           # Entry point
│   │   └── tray.rs           # System tray (menu/icon/hotkeys)
│   └── tauri.conf.json       # Tauri configuration
├── docs/                     # Documentation
│   ├── RecLite-PRD.md        # Product requirements (Chinese)
│   └── RecLite-技术设计.md    # Technical design (Chinese)
└── package.json
```

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  User Interface                  │
│        React 19 + TailwindCSS + Zustand          │
├─────────────────────────────────────────────────┤
│              Desktop Framework (IPC)             │
│                    Tauri v2                      │
├──────────────────┬──────────────────────────────┤
│    Frontend      │         Rust Backend         │
│                  │                              │
│  Camera preview  │  Screen capture (gdigrab)    │
│  Audio level     │  Audio capture (dshow)       │
│  MediaRecorder   │  Encoding (FFmpeg CLI)       │
│  Mode switching  │  File management / Tray      │
└──────────────────┴──────────────────────────────┘
```

Two recording pipelines coexist:

- **FFmpeg pipeline** (Rust): audio-only mode. `RecordingManager` (state machine) drives an FFmpeg subprocess built by `pipeline.rs`.
- **Browser capture pipeline**: all screen/camera modes. The frontend captures via `MediaRecorder`, streams bytes to disk through `plugin-fs`, and the backend converts WebM to MP4 on stop.

Control requests from the tray menu and global hotkeys are emitted as a `control:request` event and handled by the frontend, so every mode works uniformly regardless of pipeline.

### IPC

**Commands** (frontend → backend)

- `start_recording` / `pause_recording` / `resume_recording` / `stop_recording`
- `list_audio_devices` / `list_video_devices` / `list_displays`
- `get_save_path` / `set_save_path`
- Config, file management and WebM commands - see `src-tauri/src/lib.rs` for the full registry

**Events** (backend → frontend)

- `recording:state_changed` - recording state transitions
- `recording:tick` - elapsed-time updates
- `recording:saved` - file saved
- `recording:error` - recording errors
- `control:request` - tray/hotkey control requests (Rust → frontend)

### Recording state machine

```
  [Idle] ──start──▶ [Recording] ──pause──▶ [Paused]
    ▲                  │                    │
    │                  │ stop               │ resume
    │                  ▼                    ▼
    │              [Saving] ◀──stop────── [Paused]
    │                  │
    └──────done───────┘
```

## Known Issues

- Windows pause/resume is a placeholder: it requires the `SuspendThread`/`ResumeThread` Win32 API (`src-tauri/src/recording/ffmpeg.rs`).

## License

MIT License
