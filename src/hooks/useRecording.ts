import { useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { useRecordingStore } from '../stores/recordingStore'
import type { RecordingState, RecordingResult } from '../types'

export function useRecording() {
  const currentMode = useRecordingStore((s) => s.currentMode)
  const selectedAudioDevice = useRecordingStore((s) => s.selectedAudioDevice)
  const selectedVideoDevice = useRecordingStore((s) => s.selectedVideoDevice)
  const setRecordingState = useRecordingStore((s) => s.setRecordingState)
  const setElapsedTime = useRecordingStore((s) => s.setElapsedTime)
  const setLastSaveResult = useRecordingStore((s) => s.setLastSaveResult)

  // 监听后端事件
  useEffect(() => {
    const unlisteners: Array<() => void> = []

    async function setupListeners() {
      const un1 = await listen<{ state: string }>('recording:state_changed', (e) => {
        setRecordingState(e.payload.state as RecordingState)
      })
      unlisteners.push(un1)

      const un2 = await listen<{ elapsed: number }>('recording:tick', (e) => {
        setElapsedTime(e.payload.elapsed)
      })
      unlisteners.push(un2)

      const un3 = await listen<RecordingResult>('recording:saved', (e) => {
        setLastSaveResult({
          path: e.payload.path,
          filename: e.payload.filename,
        })
        setElapsedTime(0)
      })
      unlisteners.push(un3)

      const un4 = await listen<{ message: string }>('recording:error', (e) => {
        console.error('录制错误:', e.payload.message)
      })
      unlisteners.push(un4)
    }

    setupListeners()
    return () => unlisteners.forEach((un) => un())
  }, [setRecordingState, setElapsedTime, setLastSaveResult])

  const start = async () => {
    try {
      await invoke('start_recording', {
        options: {
          mode: currentMode,
          audioDevice: selectedAudioDevice,
          videoDevice: selectedVideoDevice,
        },
      })
    } catch (e) {
      console.error('开始录制失败:', e)
    }
  }

  const pause = async () => {
    try {
      await invoke('pause_recording')
    } catch (e) {
      console.error('暂停录制失败:', e)
    }
  }

  const resume = async () => {
    try {
      await invoke('resume_recording')
    } catch (e) {
      console.error('恢复录制失败:', e)
    }
  }

  const stop = async () => {
    try {
      await invoke('stop_recording')
    } catch (e) {
      console.error('停止录制失败:', e)
    }
  }

  return { start, pause, resume, stop }
}
