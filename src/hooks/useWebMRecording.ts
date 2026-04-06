import { useRef, useCallback, useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { writeFile } from '@tauri-apps/plugin-fs'
import { useRecordingStore } from '../stores/recordingStore'

interface UseWebMRecordingOptions {
  onRecordingStart?: (path: string) => void
  onRecordingStop?: (path: string, size: number) => void
  onError?: (error: string) => void
}

export function useWebMRecording(options: UseWebMRecordingOptions = {}) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const outputPathRef = useRef<string | null>(null)
  const isRecordingRef = useRef(false)
  const pendingWritesRef = useRef<Promise<void>[]>([])
  const timerIntervalRef = useRef<number | null>(null)

  const startRecording = useCallback(async (stream: MediaStream, convertToMp4 = true) => {
    if (isRecordingRef.current) {
      console.warn('[useWebMRecording] 录制已在进行中')
      return
    }

    try {
      const outputPath = await invoke<string>('start_webm_recording', {
        convertToMp4,
      })
      console.log('[useWebMRecording] 开始录制:', outputPath)

      outputPathRef.current = outputPath
      pendingWritesRef.current = []

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp8,opus',
        videoBitsPerSecond: 2500000,
      })

      mediaRecorder.ondataavailable = async (event) => {
        if (event.data.size > 0 && outputPathRef.current) {
          const writePromise = (async () => {
            try {
              const buffer = await event.data.arrayBuffer()
              const bytes = new Uint8Array(buffer)
              await writeFile(outputPathRef.current!, bytes, { append: true })
            } catch (e) {
              console.error('[useWebMRecording] 写入文件失败:', e)
            }
          })()
          pendingWritesRef.current.push(writePromise)
        }
      }

      mediaRecorder.onerror = (event) => {
        console.error('[useWebMRecording] MediaRecorder 错误:', event)
        options.onError?.('MediaRecorder 错误')
      }

      mediaRecorderRef.current = mediaRecorder
      isRecordingRef.current = true

      // 启动计时器
      useRecordingStore.getState().setElapsedTime(0)
      timerIntervalRef.current = window.setInterval(() => {
        const current = useRecordingStore.getState().elapsedTime
        useRecordingStore.getState().setElapsedTime(current + 1)
      }, 1000)

      mediaRecorder.start(500)

      options.onRecordingStart?.(outputPath)
    } catch (e) {
      console.error('[useWebMRecording] 开始录制失败:', e)
      options.onError?.(String(e))
    }
  }, [options])

  const stopRecording = useCallback(async () => {
    if (!isRecordingRef.current || !mediaRecorderRef.current) {
      console.warn('[useWebMRecording] 录制未开始')
      return
    }

    // 停止计时器
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }

    return new Promise<void>((resolve) => {
      const mediaRecorder = mediaRecorderRef.current!

      mediaRecorder.onstop = async () => {
        try {
          // 等待所有写入操作完成
          await Promise.all(pendingWritesRef.current)
          pendingWritesRef.current = []
          console.log('[useWebMRecording] 所有写入完成')

          const result = await invoke<[string, number]>('stop_webm_recording')
          console.log('[useWebMRecording] 录制完成:', result)
          options.onRecordingStop?.(result[0], result[1])
        } catch (e) {
          console.error('[useWebMRecording] 停止录制失败:', e)
          options.onError?.(String(e))
        } finally {
          mediaRecorderRef.current = null
          outputPathRef.current = null
          isRecordingRef.current = false
          resolve()
        }
      }

      mediaRecorder.stop()
    })
  }, [options])

  const isRecording = useCallback(() => {
    return isRecordingRef.current
  }, [])

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
    }
  }, [])

  return {
    startRecording,
    stopRecording,
    isRecording,
  }
}
