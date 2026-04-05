import { useRef, useEffect, useState } from 'react'
import { convertFileSrc } from '@tauri-apps/api/core'
import { useRecordingStore } from '../stores/recordingStore'
import type { RecordingFile } from '../types'

interface AudioPlayerProps {
  file: RecordingFile | null
}

export function AudioPlayer({ file }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isReady, setIsReady] = useState(false)

  const isPlaying = useRecordingStore((s) => s.isPlaying)
  const setIsPlaying = useRecordingStore((s) => s.setIsPlaying)
  const currentPlayingFile = useRecordingStore((s) => s.currentPlayingFile)

  // 当 file 变化时，重置状态
  useEffect(() => {
    setCurrentTime(0)
    setDuration(0)
    setIsReady(false)
  }, [file?.id])

  // 控制播放/暂停
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !file) return

    if (isPlaying && currentPlayingFile?.id === file.id) {
      audio.play().catch((e) => {
        console.error('[AudioPlayer] 播放失败:', e)
        setIsPlaying(false)
      })
    } else {
      audio.pause()
    }
  }, [isPlaying, file?.id, currentPlayingFile?.id, setIsPlaying])

  if (!file) {
    return (
      <div className="bg-gray-50 rounded-lg p-4 text-center text-gray-400 text-sm">
        选择文件进行播放
      </div>
    )
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  const handlePlayPause = () => {
    if (currentPlayingFile?.id !== file.id) {
      // 切换到新文件
      useRecordingStore.getState().setCurrentPlayingFile(file)
      setIsPlaying(true)
    } else {
      // 切换播放状态
      setIsPlaying(!isPlaying)
    }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    if (audioRef.current) {
      audioRef.current.currentTime = time
      setCurrentTime(time)
    }
  }

  const isCurrentFile = currentPlayingFile?.id === file.id
  const showPlaying = isCurrentFile && isPlaying

  // 使用 Tauri 的 convertFileSrc 转换文件路径
  const audioSrc = file ? convertFileSrc(file.filePath) : null

  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <audio
        ref={audioRef}
        src={audioSrc || undefined}
        onLoadedMetadata={() => {
          setDuration(audioRef.current?.duration || 0)
          setIsReady(true)
        }}
        onTimeUpdate={() => {
          setCurrentTime(audioRef.current?.currentTime || 0)
        }}
        onEnded={() => {
          setIsPlaying(false)
          setCurrentTime(0)
        }}
        onError={(e) => {
          const audio = audioRef.current
          const errorInfo = audio?.error
          // 手动构建错误信息对象，确保可以序列化
          const errorDetails: Record<string, unknown> = {
            src: audio?.src,
            networkState: audio?.networkState,
            readyState: audio?.readyState,
          }
          if (errorInfo) {
            errorDetails.errorCode = errorInfo.code
            errorDetails.errorMessage = errorInfo.message
          }
          console.error('[AudioPlayer] 音频加载失败:', JSON.stringify(errorDetails))
          setIsReady(false)
        }}
      />

      <div className="flex items-center gap-3 mb-3">
        <button
          onClick={handlePlayPause}
          disabled={!isReady}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
            showPlaying
              ? 'bg-blue-500 text-white'
              : 'bg-blue-100 text-blue-600 hover:bg-blue-200'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {showPlaying ? (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-gray-800 truncate">
            {file.fileName}
          </div>
          <div className="text-xs text-gray-500">
            {formatFileSize(file.size)} · {formatTime(file.duration)}
          </div>
        </div>
      </div>

      {isReady && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            value={currentTime}
            onChange={handleSeek}
            className="flex-1 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          <span className="text-xs text-gray-500 w-10">
            {formatTime(duration)}
          </span>
        </div>
      )}

      {!isReady && (
        <div className="text-center text-xs text-gray-400 py-2">
          加载中...
        </div>
      )}
    </div>
  )
}
