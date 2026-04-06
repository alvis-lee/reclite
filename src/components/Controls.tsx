import { Circle, Pause, Square, Play, Settings } from 'lucide-react'
import { useRecordingStore } from '../stores/recordingStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useRecordingActions } from '../hooks/useRecording'
import Timer from './Timer'

export default function Controls() {
  const recordingState = useRecordingStore((s) => s.recordingState)
  const elapsedTime = useRecordingStore((s) => s.elapsedTime)
  const toggleSettings = useSettingsStore((s) => s.toggleSettings)
  const { start, pause, resume, stop } = useRecordingActions()

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-surface/50 border-t border-border">
      <div className="flex items-center gap-2">
        {recordingState === 'idle' && (
          <button
            onClick={start}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Circle className="w-4 h-4 fill-current" />
            开始录制
          </button>
        )}

        {recordingState === 'recording' && (
          <>
            <button
              onClick={pause}
              className="flex items-center gap-2 px-3 py-2 bg-yellow-600 hover:bg-yellow-500 text-white rounded-lg text-sm transition-colors"
            >
              <Pause className="w-4 h-4" />
              暂停
            </button>
            <button
              onClick={stop}
              className="flex items-center gap-2 px-3 py-2 bg-surface hover:bg-border text-text rounded-lg text-sm transition-colors border border-border"
            >
              <Square className="w-4 h-4 fill-current" />
              停止
            </button>
          </>
        )}

        {recordingState === 'paused' && (
          <>
            <button
              onClick={resume}
              className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              恢复
            </button>
            <button
              onClick={stop}
              className="flex items-center gap-2 px-3 py-2 bg-surface hover:bg-border text-text rounded-lg text-sm transition-colors border border-border"
            >
              <Square className="w-4 h-4 fill-current" />
              停止
            </button>
          </>
        )}

        {recordingState === 'saving' && (
          <span className="text-sm text-text/60">正在保存...</span>
        )}
      </div>

      <Timer elapsed={elapsedTime} />

      <button
        onClick={toggleSettings}
        className="p-2 text-text/60 hover:text-text transition-colors rounded-lg hover:bg-surface"
        title="设置"
      >
        <Settings className="w-5 h-5" />
      </button>
    </div>
  )
}
