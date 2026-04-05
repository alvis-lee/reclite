import { useRef, useEffect } from 'react'
import { Mic, Monitor, Video, Volume2 } from 'lucide-react'
import { MODE_CONFIG } from '../types'
import type { RecordingMode } from '../types'

interface PreviewProps {
  mode: RecordingMode
  isRecording: boolean
}

// 音量电平占位组件
function AudioLevelVisualizer({ isRecording }: { isRecording: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3">
      <Mic className="w-16 h-16 text-blue-400" />
      <div className="flex items-end gap-1 h-12">
        {[3, 5, 8, 5, 3, 6, 4, 7, 3, 5].map((h, i) => (
          <div
            key={i}
            className={`w-2 rounded-full transition-all ${
              isRecording ? 'bg-blue-400 animate-pulse' : 'bg-gray-600'
            }`}
            style={{ height: `${h * 4}px` }}
          />
        ))}
      </div>
      <span className="text-sm text-gray-500">
        {isRecording ? '正在录音...' : '点击"开始录制"以开始'}
      </span>
    </div>
  )
}

// 屏幕预览占位
function ScreenPreview({ isRecording }: { isRecording: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3">
      <Monitor className="w-16 h-16 text-green-400" />
      <span className="text-sm text-gray-500">
        {isRecording ? '正在录屏...' : '准备录制屏幕'}
      </span>
    </div>
  )
}

// 摄像头预览
function CameraPreview({ isRecording }: { isRecording: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    let stream: MediaStream | null = null

    async function startPreview() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch {
        // 无摄像头权限或设备不可用，使用占位显示
      }
    }

    startPreview()
    return () => {
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="flex flex-col items-center justify-center h-full">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="max-h-full max-w-full rounded object-contain bg-gray-800"
      />
      {!videoRef.current?.srcObject && (
        <div className="flex flex-col items-center gap-3 absolute">
          <Video className="w-16 h-16 text-purple-400" />
          <span className="text-sm text-gray-500">
            {isRecording ? '正在录制摄像头...' : '准备录制摄像头'}
          </span>
        </div>
      )}
    </div>
  )
}

export default function Preview({ mode, isRecording }: PreviewProps) {
  const config = MODE_CONFIG[mode]

  return (
    <div className="flex-1 flex items-center justify-center bg-gray-900/50 rounded-lg m-3 min-h-[280px] relative overflow-hidden">
      {config.screen && config.camera ? (
        // PIP 模式：屏幕为主画面，摄像头为小窗
        <div className="relative w-full h-full flex items-center justify-center">
          <ScreenPreview isRecording={isRecording} />
          <div className="absolute bottom-3 right-3 w-32 h-24 rounded border-2 border-blue-400/50 overflow-hidden bg-gray-800">
            <CameraPreview isRecording={isRecording} />
          </div>
        </div>
      ) : config.camera ? (
        <CameraPreview isRecording={isRecording} />
      ) : config.screen ? (
        <ScreenPreview isRecording={isRecording} />
      ) : (
        <AudioLevelVisualizer isRecording={isRecording} />
      )}

      {/* 录制中指示灯 */}
      {isRecording && (
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs text-red-400 font-medium">REC</span>
        </div>
      )}
    </div>
  )
}
