import { useRef, useEffect, useCallback, useState } from 'react'
import { Mic, Monitor, Video, Play } from 'lucide-react'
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

function ScreenPreview({
  isRecording,
  onStopRecording,
  audioDeviceId,
}: {
  isRecording: boolean
  onStopRecording?: (path: string, size: number) => void
  audioDeviceId?: string | null
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPreviewing, setIsPreviewing] = useState(false)
  const [localRecording, setLocalRecording] = useState(false)

  const { startRecording, stopRecording } = useWebMRecording({
    onRecordingStop: (path, size) => {
      setLocalRecording(false)
      onStopRecording?.(path, size)
    },
    onError: (err) => {
      setError(err)
      setLocalRecording(false)
    },
  })

  const startPreview = useCallback(async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always',
        },
        audio: false,
      })

      // 如果有音频设备，获取音频流
      let audioStream: MediaStream | null = null
      if (audioDeviceId) {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audioDevice = devices.find(
          (d) => d.kind === 'audioinput' && d.label === audioDeviceId
        )
        if (audioDevice) {
          audioStream = await navigator.mediaDevices.getUserMedia({
            audio: { deviceId: { exact: audioDevice.deviceId } },
          })
        }
      }

      // 合并视频和音频轨道
      const tracks = [...screenStream.getVideoTracks()]
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks())
      }
      const combinedStream = new MediaStream(tracks)

      streamRef.current = combinedStream
      if (videoRef.current) {
        videoRef.current.srcObject = screenStream
      }
      setIsPreviewing(true)
      setError(null)

      // 监听用户停止共享
      screenStream.getVideoTracks()[0].onended = () => {
        stopPreview()
      }
    } catch (e) {
      console.error('[ScreenPreview] 获取屏幕失败:', e)
      setError('无法获取屏幕')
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
    setIsPreviewing(false)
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
    return () => {
      stopPreview()
    }
  }, [stopPreview])

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3">
        <Monitor className="w-16 h-16 text-red-400" />
        <span className="text-sm text-red-400">{error}</span>
        <button
          onClick={() => {
            setError(null)
            startPreview()
          }}
          className="px-3 py-1 text-sm bg-cyan-600 hover:bg-cyan-500 text-white rounded"
        >
          重试
        </button>
      </div>
    )
  }

  if (!isPreviewing) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3">
        <Monitor className="w-16 h-16 text-green-400" />
        <button
          onClick={startPreview}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Play className="w-4 h-4" />
          选择屏幕
        </button>
        <span className="text-sm text-text/40">点击选择要录制的屏幕或窗口</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center h-full w-full">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="max-h-full max-w-full rounded object-contain bg-surface"
      />
      {!isRecording && (
        <button
          onClick={stopPreview}
          className="mt-2 px-3 py-1 text-sm text-text/60 hover:text-text"
        >
          停止预览
        </button>
      )}
    </div>
  )
}

function CameraPreview({
  isRecording,
  onStopRecording,
  audioDeviceId,
}: {
  isRecording: boolean
  onStopRecording?: (path: string, size: number) => void
  audioDeviceId?: string | null
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [localRecording, setLocalRecording] = useState(false)

  const { startRecording, stopRecording } = useWebMRecording({
    onRecordingStop: (path, size) => {
      setLocalRecording(false)
      onStopRecording?.(path, size)
    },
    onError: (err) => {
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

function ScreenCameraPreview({
  isRecording,
  onStopRecording,
  audioDeviceId,
}: {
  isRecording: boolean
  onStopRecording?: (path: string, size: number) => void
  audioDeviceId?: string | null
}) {
  const screenVideoRef = useRef<HTMLVideoElement>(null)
  const cameraVideoRef = useRef<HTMLVideoElement>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const cameraStreamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isScreenPreviewing, setIsScreenPreviewing] = useState(false)
  const [localRecording, setLocalRecording] = useState(false)

  const { startRecording, stopRecording } = useWebMRecording({
    onRecordingStop: (path, size) => {
      setLocalRecording(false)
      onStopRecording?.(path, size)
    },
    onError: (err) => {
      setError(err)
      setLocalRecording(false)
    },
  })

  const startCameraPreview = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      cameraStreamRef.current = stream
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream
      }
    } catch (e) {
      console.error('[ScreenCameraPreview] 获取摄像头失败:', e)
    }
  }, [])

  const startScreenPreview = useCallback(async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: false,
      })

      let audioStream: MediaStream | null = null
      if (audioDeviceId) {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audioDevice = devices.find(
          (d) => d.kind === 'audioinput' && d.label === audioDeviceId
        )
        if (audioDevice) {
          audioStream = await navigator.mediaDevices.getUserMedia({
            audio: { deviceId: { exact: audioDevice.deviceId } },
          })
        }
      }

      const tracks = [...screenStream.getVideoTracks()]
      if (cameraStreamRef.current) {
        tracks.push(...cameraStreamRef.current.getVideoTracks())
      }
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks())
      }
      const combinedStream = new MediaStream(tracks)

      screenStreamRef.current = combinedStream
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = screenStream
      }
      setIsScreenPreviewing(true)
      setError(null)

      screenStream.getVideoTracks()[0].onended = () => {
        stopAllPreviews()
      }
    } catch (e) {
      console.error('[ScreenCameraPreview] 获取屏幕失败:', e)
      setError('无法获取屏幕')
    }
  }, [audioDeviceId])

  const stopAllPreviews = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop())
      cameraStreamRef.current = null
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null
    }
    setIsScreenPreviewing(false)
  }, [])

  useEffect(() => {
    startCameraPreview()
    return () => {
      stopAllPreviews()
    }
  }, [startCameraPreview, stopAllPreviews])

  useEffect(() => {
    if (isRecording && !localRecording && screenStreamRef.current) {
      setLocalRecording(true)
      startRecording(screenStreamRef.current, true)
    } else if (!isRecording && localRecording) {
      stopRecording()
    }
  }, [isRecording, localRecording, startRecording, stopRecording])

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3">
        <Monitor className="w-16 h-16 text-red-400" />
        <span className="text-sm text-red-400">{error}</span>
        <button
          onClick={() => {
            setError(null)
            startScreenPreview()
          }}
          className="px-3 py-1 text-sm bg-cyan-600 hover:bg-cyan-500 text-white rounded"
        >
          重试
        </button>
      </div>
    )
  }

  if (!isScreenPreviewing) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3">
        <div className="flex items-center gap-4">
          <Monitor className="w-12 h-12 text-green-400" />
          <span className="text-2xl text-text/40">+</span>
          <Video className="w-10 h-10 text-cyan-400" />
        </div>
        <button
          onClick={startScreenPreview}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Play className="w-4 h-4" />
          选择屏幕
        </button>
        <span className="text-sm text-text/40">摄像头已就绪，点击选择屏幕</span>
      </div>
    )
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <video
        ref={screenVideoRef}
        autoPlay
        playsInline
        muted
        className="max-h-full max-w-full rounded object-contain bg-surface"
      />
      <div className="absolute bottom-3 right-3 w-40 h-30 rounded border-2 border-cyan-400/50 overflow-hidden bg-surface">
        <video
          ref={cameraVideoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />
      </div>
      {!isRecording && (
        <button
          onClick={stopAllPreviews}
          className="absolute bottom-3 left-3 px-3 py-1 text-sm text-text/60 hover:text-text bg-surface/80 rounded"
        >
          停止预览
        </button>
      )}
    </div>
  )
}

export default function Preview({
  mode,
  isRecording,
  onStopRecording,
  audioDeviceId,
}: PreviewProps) {
  const config = MODE_CONFIG[mode]

  return (
    <div className="flex-1 flex items-center justify-center bg-base/50 rounded-lg m-3 min-h-[280px] relative overflow-hidden">
      {config.screen && config.camera ? (
        <ScreenCameraPreview
          isRecording={isRecording}
          onStopRecording={onStopRecording}
          audioDeviceId={audioDeviceId}
        />
      ) : config.camera ? (
        <CameraPreview
          isRecording={isRecording}
          onStopRecording={onStopRecording}
          audioDeviceId={audioDeviceId}
        />
      ) : config.screen ? (
        <ScreenPreview
          isRecording={isRecording}
          onStopRecording={onStopRecording}
          audioDeviceId={audioDeviceId}
        />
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
