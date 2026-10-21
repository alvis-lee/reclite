import { create } from 'zustand'
import { invoke } from '@tauri-apps/api/core'
import type { RecordingMode, RecordingState, Device, DisplayDevice, RecordingFile } from '../types'

interface RecordingStore {
  // 录制状态
  currentMode: RecordingMode
  recordingState: RecordingState
  elapsedTime: number
  lastSaveResult: { path: string; filename: string } | null

  // 设备
  audioDevices: Device[]
  videoDevices: Device[]
  selectedAudioDevice: string | null
  selectedVideoDevice: string | null

  // 显示器
  displays: DisplayDevice[]
  selectedDisplay: DisplayDevice | null

  // 录制文件列表（仅当前会话）
  recordingFiles: RecordingFile[]
  currentPlayingFile: RecordingFile | null
  isPlaying: boolean

  // 动作
  setMode: (mode: RecordingMode) => boolean
  setRecordingState: (state: RecordingState) => void
  setElapsedTime: (seconds: number) => void
  setLastSaveResult: (result: { path: string; filename: string } | null) => void
  setAudioDevices: (devices: Device[]) => void
  setVideoDevices: (devices: Device[]) => void
  selectAudioDevice: (name: string | null) => void
  selectVideoDevice: (name: string | null) => void
  setDisplays: (displays: DisplayDevice[]) => void
  selectDisplay: (display: DisplayDevice | null) => void

  // 文件列表操作
  addRecordingFile: (file: RecordingFile) => void
  removeRecordingFile: (id: string) => void
  renameRecordingFile: (id: string, newName: string, newPath: string) => void
  setCurrentPlayingFile: (file: RecordingFile | null) => void
  setIsPlaying: (playing: boolean) => void
}

export const useRecordingStore = create<RecordingStore>()((set, get) => ({
  currentMode: 'audio-only',
  recordingState: 'idle',
  elapsedTime: 0,
  lastSaveResult: null,

  audioDevices: [],
  videoDevices: [],
  selectedAudioDevice: null,
  selectedVideoDevice: null,

  displays: [],
  selectedDisplay: null,

  // 录制文件列表（仅当前会话）
  recordingFiles: [],
  currentPlayingFile: null,
  isPlaying: false,

  setMode: (mode) => {
    // 录制中禁止切换模式
    if (get().recordingState !== 'idle') return false
    set({ currentMode: mode })
    return true
  },

  // 状态变化同步到 Rust 托盘, 作为托盘菜单/图标/tooltip 的数据源
  setRecordingState: (state) => {
    set({ recordingState: state })
    invoke('sync_recording_state', { state }).catch(() => {})
  },
  // 计时同步到托盘 tooltip (FFmpeg 与前端录制两条路径统一经此)
  setElapsedTime: (seconds) => {
    set({ elapsedTime: seconds })
    invoke('update_tray_elapsed', { seconds }).catch(() => {})
  },
  setLastSaveResult: (result) => set({ lastSaveResult: result }),

  setAudioDevices: (devices) => {
    const state = get()
    // 如果当前选中的设备不在新列表中，自动选中第一个
    const selectedStillExists = devices.some((d) => d.name === state.selectedAudioDevice)
    set({
      audioDevices: devices,
      selectedAudioDevice: selectedStillExists
        ? state.selectedAudioDevice
        : devices[0]?.name ?? null,
    })
  },

  setVideoDevices: (devices) => {
    const state = get()
    const selectedStillExists = devices.some((d) => d.name === state.selectedVideoDevice)
    set({
      videoDevices: devices,
      selectedVideoDevice: selectedStillExists
        ? state.selectedVideoDevice
        : devices[0]?.name ?? null,
    })
  },

  selectAudioDevice: (name) => set({ selectedAudioDevice: name }),
  selectVideoDevice: (name) => set({ selectedVideoDevice: name }),

  setDisplays: (displays) => {
    const state = get()
    // 如果当前选中的显示器不在新列表中，自动选中主显示器或第一个
    const selectedStillExists = displays.some((d) => d.id === state.selectedDisplay?.id)
    const primaryDisplay = displays.find((d) => d.isPrimary)
    set({
      displays,
      selectedDisplay: selectedStillExists
        ? state.selectedDisplay
        : primaryDisplay ?? displays[0] ?? null,
    })
  },

  selectDisplay: (display) => set({ selectedDisplay: display }),

  // 文件列表操作
  addRecordingFile: (file) => {
    set((state) => ({
      recordingFiles: [file, ...state.recordingFiles],
    }))
  },

  removeRecordingFile: (id) => {
    set((state) => ({
      recordingFiles: state.recordingFiles.filter((f) => f.id !== id),
      // 如果删除的是当前播放的文件，清空播放状态
      currentPlayingFile: state.currentPlayingFile?.id === id ? null : state.currentPlayingFile,
      isPlaying: state.currentPlayingFile?.id === id ? false : state.isPlaying,
    }))
  },

  renameRecordingFile: (id, newName, newPath) => {
    set((state) => ({
      recordingFiles: state.recordingFiles.map((f) =>
        f.id === id ? { ...f, fileName: newName, filePath: newPath } : f
      ),
      currentPlayingFile:
        state.currentPlayingFile?.id === id
          ? { ...state.currentPlayingFile, fileName: newName, filePath: newPath }
          : state.currentPlayingFile,
    }))
  },

  setCurrentPlayingFile: (file) => set({ currentPlayingFile: file }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
}))
