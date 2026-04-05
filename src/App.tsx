import { useRecordingStore } from './stores/recordingStore'
import { useSettingsStore } from './stores/settingsStore'
import { useDevices } from './hooks/useDevices'
import { useRecordingEvents } from './hooks/useRecording'
import { MODE_CONFIG } from './types'
import ModeTabs from './components/ModeTabs'
import Preview from './components/Preview'
import DeviceSelector from './components/DeviceSelector'
import Controls from './components/Controls'
import Settings from './components/Settings'

export default function App() {
  // 初始化设备枚举和后端事件监听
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
  const isSettingsOpen = useSettingsStore((s) => s.isSettingsOpen)

  const config = MODE_CONFIG[currentMode]
  const isRecording = recordingState !== 'idle'

  return (
    <div className="h-screen flex flex-col bg-gray-900 text-white relative select-none">
      {/* 顶部：模式标签 */}
      <ModeTabs />

      {/* 中间：预览区域 */}
      <Preview mode={currentMode} isRecording={isRecording} />

      {/* 设备选择 */}
      {(config.audio || config.camera) && !isRecording && (
        <div className="flex gap-4 px-4 pb-2">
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

      {/* 底部：控制栏 */}
      <Controls />

      {/* 设置面板覆盖层 */}
      {isSettingsOpen && <Settings />}
    </div>
  )
}
