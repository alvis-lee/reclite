import { useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { useRecordingStore } from '../stores/recordingStore'
import type { RecordingState, RecordingResult } from '../types'

// 在 App 根组件调用，注册后端事件监听器
export function useRecordingEvents() {
  useEffect(() => {
    const unlisteners: Array<() => void> = []
    let cancelled = false

    async function setupListeners() {
      const un1 = await listen<{ state: string }>('recording:state_changed', (e) => {
        if (!cancelled) {
          useRecordingStore.getState().setRecordingState(e.payload.state as RecordingState)
        }
      })
      if (cancelled) { un1(); return }
      unlisteners.push(un1)

      const un2 = await listen<{ elapsed: number }>('recording:tick', (e) => {
        if (!cancelled) {
          useRecordingStore.getState().setElapsedTime(e.payload.elapsed)
        }
      })
      if (cancelled) { un2(); return }
      unlisteners.push(un2)

      const un3 = await listen<RecordingResult>('recording:saved', (e) => {
        if (!cancelled) {
          const store = useRecordingStore.getState()
          store.setLastSaveResult({
            path: e.payload.path,
            filename: e.payload.filename,
          })
          store.setElapsedTime(0)
        }
      })
      if (cancelled) { un3(); return }
      unlisteners.push(un3)

      const un4 = await listen<{ message: string }>('recording:error', (e) => {
        console.error('录制错误:', e.payload.message)
      })
      if (cancelled) { un4(); return }
      unlisteners.push(un4)
    }

    setupListeners()

    return () => {
      cancelled = true
      unlisteners.forEach((un) => un())
    }
  }, [])
}

// 在 Controls 组件调用，提供录制操作方法
export function useRecordingActions() {
  const currentMode = useRecordingStore((s) => s.currentMode)
  const selectedAudioDevice = useRecordingStore((s) => s.selectedAudioDevice)
  const selectedVideoDevice = useRecordingStore((s) => s.selectedVideoDevice)

  const start = async () => {
    try {
      await invoke('start_recording', {
        options: {
          mode: currentMode,
          audioDevice: selectedAudioDevice,
          videoDevice: selectedVideoDevice,
        },
      })
      useRecordingStore.getState().setRecordingState('recording')
    } catch (e) {
      console.error('开始录制失败:', e)
    }
  }

  const pause = async () => {
    try {
      await invoke('pause_recording')
      useRecordingStore.getState().setRecordingState('paused')
    } catch (e) {
      console.error('暂停录制失败:', e)
    }
  }

  const resume = async () => {
    try {
      await invoke('resume_recording')
      useRecordingStore.getState().setRecordingState('recording')
    } catch (e) {
      console.error('恢复录制失败:', e)
    }
  }

  const stop = async () => {
    try {
      useRecordingStore.getState().setRecordingState('saving')
      await invoke('stop_recording')
    } catch (e) {
      console.error('停止录制失败:', e)
      useRecordingStore.getState().setRecordingState('idle')
    }
  }

  return { start, pause, resume, stop }
}
