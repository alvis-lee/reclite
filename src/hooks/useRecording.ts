import { useEffect, useRef } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { open } from '@tauri-apps/plugin-dialog'
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification'
import { useRecordingStore } from '../stores/recordingStore'
import { useSettingsStore } from '../stores/settingsStore'
import type { RecordingState, RecordingResult, RecordingMode } from '../types'
import { MODE_CONFIG } from '../types'

function isFrontendRecordingMode(mode: RecordingMode): boolean {
  const config = MODE_CONFIG[mode]
  // 所有包含屏幕或摄像头的模式都使用前端录制
  return config.screen || config.camera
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

// 在 Controls 组件调用，提供录制操作方法；各操作返回是否成功，供托盘/快捷键路径反馈通知
export function useRecordingActions() {
  const currentMode = useRecordingStore((s) => s.currentMode)
  const selectedAudioDevice = useRecordingStore((s) => s.selectedAudioDevice)
  const selectedVideoDevice = useRecordingStore((s) => s.selectedVideoDevice)

  const start = async () => {
    console.log('[useRecordingActions] 开始录制，模式:', currentMode)

    // 屏幕和摄像头模式使用前端录制（Preview 组件处理）
    if (isFrontendRecordingMode(currentMode)) {
      console.log('[useRecordingActions] 使用前端录制')
      useRecordingStore.getState().setRecordingState('recording')
      return true
    }

    // 仅录音模式使用后端 FFmpeg
    try {
      await invoke('start_recording', {
        options: {
          mode: currentMode,
          audioDevice: selectedAudioDevice,
          videoDevice: selectedVideoDevice,
        },
      })
      console.log('[useRecordingActions] start_recording 调用成功')
      useRecordingStore.getState().setRecordingState('recording')
      return true
    } catch (e) {
      console.error('[useRecordingActions] 开始录制失败:', e)
      return false
    }
  }

  const pause = async () => {
    console.log('[useRecordingActions] 调用 pause_recording')
    try {
      await invoke('pause_recording')
      console.log('[useRecordingActions] pause_recording 调用成功')
      useRecordingStore.getState().setRecordingState('paused')
      return true
    } catch (e) {
      console.error('[useRecordingActions] 暂停录制失败:', e)
      return false
    }
  }

  const resume = async () => {
    console.log('[useRecordingActions] 调用 resume_recording')
    try {
      await invoke('resume_recording')
      console.log('[useRecordingActions] resume_recording 调用成功')
      useRecordingStore.getState().setRecordingState('recording')
      return true
    } catch (e) {
      console.error('[useRecordingActions] 恢复录制失败:', e)
      return false
    }
  }

  const stop = async () => {
    console.log('[useRecordingActions] 停止录制，模式:', currentMode)

    // 屏幕和摄像头模式使用前端录制（Preview 组件处理）
    if (isFrontendRecordingMode(currentMode)) {
      console.log('[useRecordingActions] 使用前端停止')
      useRecordingStore.getState().setRecordingState('saving')
      return true
    }

    // 仅录音模式使用后端 FFmpeg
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
      return true
    } catch (e) {
      console.error('[useRecordingActions] 停止录制失败:', e)
      useRecordingStore.getState().setRecordingState('idle')
      return false
    }
  }

  return { start, pause, resume, stop }
}

// 窗口隐藏时用系统通知反馈控制结果
async function notifyControlResult(body: string) {
  try {
    let granted = await isPermissionGranted()
    if (!granted) granted = (await requestPermission()) === 'granted'
    if (granted) {
      await sendNotification({ title: 'RecLite', body })
    }
  } catch (e) {
    console.error('[useControlRequests] 发送通知失败:', e)
  }
}

// 在 App 根组件调用：监听托盘菜单与全局快捷键发来的控制请求，按当前录制状态执行
export function useControlRequests() {
  const { start, pause, resume, stop } = useRecordingActions()
  // 事件回调只注册一次, 用 ref 持有最新 actions, 保证拿到当前模式与设备
  const actionsRef = useRef({ start, pause, resume, stop })
  actionsRef.current = { start, pause, resume, stop }

  useEffect(() => {
    let cancelled = false
    let unlisten: (() => void) | undefined

    async function setup() {
      const un = await listen<{ action: string }>('control:request', async (e) => {
        const { action } = e.payload
        const state = useRecordingStore.getState().recordingState
        console.log('[useControlRequests] 控制请求:', action, '当前状态:', state)

        // 保存中忽略一切控制请求
        if (state === 'saving') return

        const actions = actionsRef.current
        if (action === 'toggle-record') {
          if (state === 'idle') {
            if (!(await actions.start())) {
              await notifyControlResult('开始录制失败, 请检查设备是否可用')
            }
          } else if (!(await actions.stop())) {
            await notifyControlResult('停止录制失败')
          }
        } else if (action === 'toggle-pause') {
          if (state === 'recording') {
            if (!(await actions.pause())) {
              await notifyControlResult('暂停录制失败')
            }
          } else if (state === 'paused') {
            if (!(await actions.resume())) {
              await notifyControlResult('恢复录制失败')
            }
          }
        } else if (action === 'stop' && state !== 'idle') {
          if (!(await actions.stop())) {
            await notifyControlResult('停止录制失败')
          }
        }
      })
      if (cancelled) {
        un()
        return
      }
      unlisten = un
    }

    setup()

    return () => {
      cancelled = true
      unlisten?.()
    }
  }, [])
}
