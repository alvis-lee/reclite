import { create } from 'zustand'
import type { RecordingMode, RecordingState, Device } from '../types'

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

  // 动作
  setMode: (mode: RecordingMode) => boolean
  setRecordingState: (state: RecordingState) => void
  setElapsedTime: (seconds: number) => void
  setLastSaveResult: (result: { path: string; filename: string } | null) => void
  setAudioDevices: (devices: Device[]) => void
  setVideoDevices: (devices: Device[]) => void
  selectAudioDevice: (name: string | null) => void
  selectVideoDevice: (name: string | null) => void
}

export const useRecordingStore = create<RecordingStore>()((set, get) => ({
  currentMode: 'screen-audio',
  recordingState: 'idle',
  elapsedTime: 0,
  lastSaveResult: null,

  audioDevices: [],
  videoDevices: [],
  selectedAudioDevice: null,
  selectedVideoDevice: null,

  setMode: (mode) => {
    // 录制中禁止切换模式
    if (get().recordingState !== 'idle') return false
    set({ currentMode: mode })
    return true
  },

  setRecordingState: (state) => set({ recordingState: state }),
  setElapsedTime: (seconds) => set({ elapsedTime: seconds }),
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
}))
