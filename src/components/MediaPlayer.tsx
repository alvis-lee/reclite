import { useRef, useEffect, useState } from 'react'
import { convertFileSrc } from '@tauri-apps/api/core'
import { useRecordingStore } from '../stores/recordingStore'
import { MODE_CONFIG } from '../types'
import type { RecordingFile } from '../types'

interface MediaPlayerProps {
  file: RecordingFile | null
}

export function MediaPlayer({ file }: MediaPlayerProps) {
  const mediaRef = useRef<HTMLVideoElement>(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isReady, setIsReady] = useState(false)

  const isPlaying = useRecordingStore((s) => s.isPlaying)
  const setIsPlaying = useRecordingStore((s) => s.setIsPlaying)
  const currentPlayingFile = useRecordingStore((s) => s.currentPlayingFile)

  const hasVideo = file ? (MODE_CONFIG[file.mode].screen || MODE_CONFIG[file.mode].camera) : false

  useEffect(() => {
    setCurrentTime(0)
    setDuration(0)
    setIsReady(false)
  }, [file?.id])

  useEffect(() => {
    const media = mediaRef.current
    if (!media || !file) return

    if (isPlaying && currentPlayingFile?.id === file.id) {
      media.play().catch((e) => {
        console.error('[MediaPlayer] 播放失败:', e)
        setIsPlaying(false)
      })
    } else {
      media.pause()
    }
  }, [isPlaying, file?.id, currentPlayingFile?.id, setIsPlaying])

  if (!file) {
    return (
      <div className="bg-surface rounded-lg p-4 text-center text-text/60 text-sm">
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
      useRecordingStore.getState().setCurrentPlayingFile(file)
      setIsPlaying(true)
    } else {
      setIsPlaying(!isPlaying)
    }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    if (mediaRef.current) {
      mediaRef.current.currentTime = time
      setCurrentTime(time)
    }
  }

  const isCurrentFile = currentPlayingFile?.id === file.id
  const showPlaying = isCurrentFile && isPlaying

  const mediaSrc = file ? convertFileSrc(file.filePath) : null

  return (
    <div className="bg-surface rounded-lg p-4">
      {hasVideo ? (
        <video
          ref={mediaRef}
          src={mediaSrc || undefined}
          className="w-full rounded-lg mb-3 bg-black"
          onLoadedMetadata={() => {
            setDuration(mediaRef.current?.duration || 0)
            setIsReady(true)
          }}
          onTimeUpdate={() => {
            setCurrentTime(mediaRef.current?.currentTime || 0)
          }}
          onEnded={() => {
            setIsPlaying(false)
            setCurrentTime(0)
          }}
          onError={() => {
            const media = mediaRef.current
            const errorInfo = media?.error
            const errorDetails: Record<string, unknown> = {
              src: media?.src,
              networkState: media?.networkState,
              readyState: media?.readyState,
            }
            if (errorInfo) {
              errorDetails.errorCode = errorInfo.code
              errorDetails.errorMessage = errorInfo.message
            }
            console.error('[MediaPlayer] 视频加载失败:', JSON.stringify(errorDetails))
            setIsReady(false)
          }}
        />
      ) : (
        <audio
          ref={mediaRef as React.RefObject<HTMLAudioElement>}
          src={mediaSrc || undefined}
          onLoadedMetadata={() => {
            setDuration(mediaRef.current?.duration || 0)
            setIsReady(true)
          }}
          onTimeUpdate={() => {
            setCurrentTime(mediaRef.current?.currentTime || 0)
          }}
          onEnded={() => {
            setIsPlaying(false)
            setCurrentTime(0)
          }}
          onError={() => {
            const media = mediaRef.current
            const errorInfo = media?.error
            const errorDetails: Record<string, unknown> = {
              src: media?.src,
              networkState: media?.networkState,
              readyState: media?.readyState,
            }
            if (errorInfo) {
              errorDetails.errorCode = errorInfo.code
              errorDetails.errorMessage = errorInfo.message
            }
            console.error('[MediaPlayer] 音频加载失败:', JSON.stringify(errorDetails))
            setIsReady(false)
          }}
        />
      )}

      <div className="flex items-center gap-3 mb-3">
        <button
          onClick={handlePlayPause}
          disabled={!isReady}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
            showPlaying
              ? 'bg-cyan-500 text-white'
              : 'bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30'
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
          <div className="text-sm font-medium text-text truncate">
            {file.fileName}
          </div>
          <div className="text-xs text-text/60">
            {formatFileSize(file.size)} · {formatTime(file.duration)}
          </div>
        </div>
      </div>

      {isReady && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-text/60 w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            value={currentTime}
            onChange={handleSeek}
            className="flex-1 h-1 bg-border rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
          <span className="text-xs text-text/60 w-10">
            {formatTime(duration)}
          </span>
        </div>
      )}

      {!isReady && (
        <div className="text-center text-xs text-text/40 py-2">
          加载中...
        </div>
      )}
    </div>
  )
}
