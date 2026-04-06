import { useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { open } from '@tauri-apps/plugin-dialog'
import { useRecordingStore } from '../stores/recordingStore'
import { useSettingsStore } from '../stores/settingsStore'
import type { RecordingState, RecordingResult, RecordingMode } from '../types'
import { MODE_CONFIG } from '../types'

function isFrontendRecordingMode(mode: RecordingMode): boolean {
  const config = MODE_CONFIG[mode]
  return config.camera && !config.screen
}

// 在 App 根组件调用，注册后端事件监听器
export function useRecordingEvents() {
  useEffect(() => {
    const unlisteners: Array<() => void> = []
    let cancelled = false

    async function setupListeners() {
      console.log('[useRecordingEvents] 设置后端事件监听器...')

      const un1 = await listen<{ state: string }>('recording:state_changed', (e) => {
        console.log('[useRecordingEvents] 收到状态变更事件:', e.payload.state)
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
        console.log('[useRecordingEvents] 收到录制保存事件:', e.payload.filename)
        if (!cancelled) {
          const store = useRecordingStore.getState()
          store.setLastSaveResult({
            path: e.payload.path,
            filename: e.payload.filename,
          })
          store.setElapsedTime(0)

          // 添加录制文件到列表
          const newFile = {
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            fileName: e.payload.filename,
            filePath: e.payload.path,
            duration: store.elapsedTime,
            size: e.payload.sizeBytes,
            createdAt: Date.now(),
            mode: store.currentMode,
          }
          store.addRecordingFile(newFile)
        }
      })
      if (cancelled) { un3(); return }
      unlisteners.push(un3)

      const un4 = await listen<{ message: string }>('recording:error', (e) => {
        console.error('[useRecordingEvents] 收到录制错误事件:', e.payload.message)
      })
      if (cancelled) { un4(); return }
      unlisteners.push(un4)

      console.log('[useRecordingEvents] 事件监听器设置完成')
    }

    setupListeners()

    return () => {
      console.log('[useRecordingEvents] 清理事件监听器')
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
  const selectedDisplay = useRecordingStore((s) => s.selectedDisplay)

  const start = async () => {
    console.log('[useRecordingActions] 开始录制，模式:', currentMode)

    // 摄像头模式使用前端录制（Preview 组件处理）
    if (isFrontendRecordingMode(currentMode)) {
      console.log('[useRecordingActions] 使用前端录制（摄像头模式）')
      useRecordingStore.getState().setRecordingState('recording')
      return
    }

    // 其他模式使用后端 FFmpeg
    try {
      await invoke('start_recording', {
        options: {
          mode: currentMode,
          audioDevice: selectedAudioDevice,
          videoDevice: selectedVideoDevice,
          display: selectedDisplay,
        },
      })
      console.log('[useRecordingActions] start_recording 调用成功')
      useRecordingStore.getState().setRecordingState('recording')
    } catch (e) {
      console.error('[useRecordingActions] 开始录制失败:', e)
    }
  }

  const pause = async () => {
    console.log('[useRecordingActions] 调用 pause_recording')
    try {
      await invoke('pause_recording')
      console.log('[useRecordingActions] pause_recording 调用成功')
      useRecordingStore.getState().setRecordingState('paused')
    } catch (e) {
      console.error('[useRecordingActions] 暂停录制失败:', e)
    }
  }

  const resume = async () => {
    console.log('[useRecordingActions] 调用 resume_recording')
    try {
      await invoke('resume_recording')
      console.log('[useRecordingActions] resume_recording 调用成功')
      useRecordingStore.getState().setRecordingState('recording')
    } catch (e) {
      console.error('[useRecordingActions] 恢复录制失败:', e)
    }
  }

  const stop = async () => {
    console.log('[useRecordingActions] 停止录制，模式:', currentMode)

    // 摄像头模式使用前端录制（Preview 组件处理）
    if (isFrontendRecordingMode(currentMode)) {
      console.log('[useRecordingActions] 使用前端停止（摄像头模式）')
      useRecordingStore.getState().setRecordingState('saving')
      return
    }

    // 其他模式使用后端 FFmpeg
    try {
      useRecordingStore.getState().setRecordingState('saving')
      const result = await invoke<RecordingResult>('stop_recording')
      console.log('[useRecordingActions] stop_recording 调用成功:', result)

      // 启用"询问保存位置"时，弹窗让用户选择目录并移动文件
      const { askSaveLocation } = useSettingsStore.getState()
      if (askSaveLocation) {
        console.log('[useRecordingActions] 询问保存位置...')
        const selected = await open({
          directory: true,
          multiple: false,
          title: '选择录制文件保存位置',
        })
        if (selected) {
          console.log('[useRecordingActions] 用户选择保存位置:', selected)
          const newPath = await invoke<string>('move_recording_file', {
            fromPath: result.path,
            toDir: selected,
          })
          console.log('[useRecordingActions] 文件已移动到:', newPath)
          useRecordingStore.getState().setLastSaveResult({
            path: newPath,
            filename: newPath.split(/[/\\]/).pop() || result.filename,
          })
        }
      }
    } catch (e) {
      console.error('[useRecordingActions] 停止录制失败:', e)
      useRecordingStore.getState().setRecordingState('idle')
    }
  }

  return { start, pause, resume, stop }
}
