import { useRecordingStore } from '../stores/recordingStore'
import { MODE_LABELS, MODE_CONFIG } from '../types'
import type { RecordingMode } from '../types'

const MODES: RecordingMode[] = [
  'audio-only',
  'screen-only',
  'camera-only',
  'screen-audio',
  'camera-audio',
  'screen-camera-audio',
]

export default function ModeTabs() {
  const currentMode = useRecordingStore((s) => s.currentMode)
  const recordingState = useRecordingStore((s) => s.recordingState)
  const setMode = useRecordingStore((s) => s.setMode)

  const isRecording = recordingState !== 'idle'

  return (
    <div className="flex border-b border-border bg-surface/50">
      {MODES.map((mode) => {
        const isActive = mode === currentMode
        const config = MODE_CONFIG[mode]
        const isDisabled = isRecording && !isActive

        return (
          <button
            key={mode}
            className={`
              px-3 py-2 text-xs font-medium transition-colors relative
              ${isActive
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-text/60 hover:text-text'
              }
              ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `}
            onClick={() => !isDisabled && setMode(mode)}
            disabled={isDisabled}
            title={
              config.audio ? '麦克风' : ''
            }
          >
            {MODE_LABELS[mode]}
          </button>
        )
      })}
    </div>
  )
}
