import { useRef, useEffect, useCallback, useState } from 'react'
import { Mic, Monitor, Video } from 'lucide-react'
import { MODE_CONFIG } from '../types'
import type { RecordingMode } from '../types'
import { useWebMRecording } from '../hooks/useWebMRecording'

interface PreviewProps {
  mode: RecordingMode
  isRecording: boolean
  onStopRecording?: (path: string, size: number) => void
  audioDeviceId?: string | null
}

function AudioLevelVisualizer({ isRecording }: { isRecording: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3">
      <Mic className="w-16 h-16 text-cyan-400" />
      <div className="flex items-end gap-1 h-12">
        {[3, 5, 8, 5, 3, 6, 4, 7, 3, 5].map((h, i) => (
          <div
            key={i}
            className={`w-2 rounded-full transition-all ${
              isRecording ? 'bg-cyan-400 animate-pulse' : 'bg-border'
            }`}
            style={{ height: `${h * 4}px` }}
          />
        ))}
      </div>
      <span className="text-sm text-text/40">
        {isRecording ? '正在录音...' : '点击"开始录制"以开始'}
      </span>
    </div>
  )
}

function ScreenPreview({ isRecording }: { isRecording: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3">
      <Monitor className="w-16 h-16 text-green-400" />
      <span className="text-sm text-text/40">
        {isRecording ? '正在录屏...' : '准备录制屏幕'}
      </span>
    </div>
  )
}

function CameraPreview({ isRecording, onStopRecording, audioDeviceId }: {
  isRecording: boolean
  onStopRecording?: (path: string, size: number) => void
  audioDeviceId?: string | null
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [localRecording, setLocalRecording] = useState(false)

  const { startRecording, stopRecording } = useWebMRecording({
    onRecordingStart: (path) => {
      console.log('[CameraPreview] 录制开始:', path)
    },
    onRecordingStop: (path, size) => {
      console.log('[CameraPreview] 录制结束:', path, size)
      setLocalRecording(false)
      onStopRecording?.(path, size)
    },
    onError: (err) => {
      console.error('[CameraPreview] 录制错误:', err)
      setError(err)
      setLocalRecording(false)
    },
  })

  const startPreview = useCallback(async () => {
    try {
      let audioConstraints: MediaTrackConstraints | boolean = false

      if (audioDeviceId) {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audioDevice = devices.find(
          (d) => d.kind === 'audioinput' && d.label === audioDeviceId
        )
        if (audioDevice) {
          audioConstraints = { deviceId: { exact: audioDevice.deviceId } }
        } else {
          console.warn('[CameraPreview] 未找到匹配的音频设备，使用默认设备')
          audioConstraints = true
        }
      }

      const constraints: MediaStreamConstraints = {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: audioConstraints,
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setError(null)
    } catch (e) {
      console.error('[CameraPreview] 获取摄像头失败:', e)
      setError('无法访问摄像头')
    }
  }, [audioDeviceId])

  const stopPreview = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  useEffect(() => {
    if (isRecording && !localRecording && streamRef.current) {
      setLocalRecording(true)
      startRecording(streamRef.current, true)
    } else if (!isRecording && localRecording) {
      stopRecording()
    }
  }, [isRecording, localRecording, startRecording, stopRecording])

  useEffect(() => {
    startPreview()
    return () => {
      stopPreview()
    }
  }, [startPreview, stopPreview])

  return (
    <div className="flex flex-col items-center justify-center h-full w-full">
      {error ? (
        <div className="flex flex-col items-center gap-3">
          <Video className="w-16 h-16 text-red-400" />
          <span className="text-sm text-red-400">{error}</span>
        </div>
      ) : (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="max-h-full max-w-full rounded object-contain bg-surface"
        />
      )}
    </div>
  )
}

export default function Preview({ mode, isRecording, onStopRecording, audioDeviceId }: PreviewProps) {
  const config = MODE_CONFIG[mode]

  return (
    <div className="flex-1 flex items-center justify-center bg-base/50 rounded-lg m-3 min-h-[280px] relative overflow-hidden">
      {config.screen && config.camera ? (
        <div className="relative w-full h-full flex items-center justify-center">
          <ScreenPreview isRecording={isRecording} />
          <div className="absolute bottom-3 right-3 w-32 h-24 rounded border-2 border-cyan-400/50 overflow-hidden bg-surface">
            <CameraPreview isRecording={isRecording} audioDeviceId={audioDeviceId} />
          </div>
        </div>
      ) : config.camera ? (
        <CameraPreview isRecording={isRecording} onStopRecording={onStopRecording} audioDeviceId={audioDeviceId} />
      ) : config.screen ? (
        <ScreenPreview isRecording={isRecording} />
      ) : (
        <AudioLevelVisualizer isRecording={isRecording} />
      )}

      {isRecording && (
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs text-red-400 font-medium">REC</span>
        </div>
      )}
    </div>
  )
}
