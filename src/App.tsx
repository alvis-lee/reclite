import { useRecordingStore } from './stores/recordingStore'
import { useSettingsStore } from './stores/settingsStore'
import { useDevices } from './hooks/useDevices'
import { useRecordingEvents } from './hooks/useRecording'
import { MODE_CONFIG } from './types'
import ModeTabs from './components/ModeTabs'
import Preview from './components/Preview'
import DeviceSelector from './components/DeviceSelector'
import DisplaySelector from './components/DisplaySelector'
import Controls from './components/Controls'
import Settings from './components/Settings'
import { AudioVisualizer } from './components/AudioVisualizer'
import { RecordingList } from './components/RecordingList'

export default function App() {
  useDevices()
  useRecordingEvents()

  const currentMode = useRecordingStore((s) => s.currentMode)
  const recordingState = useRecordingStore((s) => s.recordingState)
  const audioDevices = useRecordingStore((s) => s.audioDevices)
  const videoDevices = useRecordingStore((s) => s.videoDevices)
  const selectedAudioDevice = useRecordingStore((s) => s.selectedAudioDevice)
  const selectedVideoDevice = useRecordingStore((s) => s.selectedVideoDevice)
  const selectAudioDevice = useRecordingStore((s) => s.selectAudioDevice)
  const selectVideoDevice = useRecordingStore((s) => s.selectVideoDevice)
  const displays = useRecordingStore((s) => s.displays)
  const selectedDisplay = useRecordingStore((s) => s.selectedDisplay)
  const selectDisplay = useRecordingStore((s) => s.selectDisplay)
  const isSettingsOpen = useSettingsStore((s) => s.isSettingsOpen)
  const addRecordingFile = useRecordingStore((s) => s.addRecordingFile)
  const setLastSaveResult = useRecordingStore((s) => s.setLastSaveResult)
  const setRecordingState = useRecordingStore((s) => s.setRecordingState)
  const elapsedTime = useRecordingStore((s) => s.elapsedTime)
  const setElapsedTime = useRecordingStore((s) => s.setElapsedTime)

  const config = MODE_CONFIG[currentMode]
  const isRecording = recordingState === 'recording'
  const isAudioMode = config.audio && !config.screen && !config.camera

  const handleStopRecording = (path: string, size: number) => {
    console.log('[App] 前端录制完成:', path, size)
    const filename = path.split(/[/\\]/).pop() || 'recording.mp4'

    setLastSaveResult({ path, filename })
    setRecordingState('idle')

    const newFile = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      fileName: filename,
      filePath: path,
      duration: elapsedTime,
      size,
      createdAt: Date.now(),
      mode: currentMode,
    }
    addRecordingFile(newFile)

    setElapsedTime(0)
  }

  return (
    <div className="h-screen flex flex-col bg-base text-text relative select-none overflow-hidden">
      <ModeTabs />

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 min-h-0">
            <Preview mode={currentMode} isRecording={isRecording} onStopRecording={handleStopRecording} audioDeviceId={selectedAudioDevice} />
          </div>

          {isAudioMode && (
            <div className="bg-surface border-t border-border">
              <AudioVisualizer isRecording={isRecording} />
            </div>
          )}

          {(config.audio || config.camera || config.screen) && !isRecording && (
            <div className="flex gap-4 px-4 py-2 bg-surface flex-wrap">
              {config.screen && displays.length > 1 && (
                <DisplaySelector
                  displays={displays}
                  selected={selectedDisplay}
                  onChange={selectDisplay}
                />
              )}
              {config.audio && (
                <DeviceSelector
                  label="麦克风"
                  devices={audioDevices}
                  selected={selectedAudioDevice}
                  onChange={selectAudioDevice}
                />
              )}
              {config.camera && (
                <DeviceSelector
                  label="摄像头"
                  devices={videoDevices}
                  selected={selectedVideoDevice}
                  onChange={selectVideoDevice}
                />
              )}
            </div>
          )}

          <Controls />
        </div>

        <div className="w-80 bg-surface border-l border-border flex flex-col">
          <div className="px-4 py-3 border-b border-border">
            <h2 className="text-sm font-medium text-text/80">录制文件</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <RecordingList />
          </div>
        </div>
      </div>

      {isSettingsOpen && <Settings />}
    </div>
  )
}
