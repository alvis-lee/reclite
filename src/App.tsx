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
import { AudioVisualizer } from './components/AudioVisualizer'
import { RecordingList } from './components/RecordingList'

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

    // 重置计时器
    setElapsedTime(0)
  }

  return (
    <div className="h-screen flex flex-col bg-gray-900 text-white relative select-none overflow-hidden">
      {/* 顶部：模式标签 */}
      <ModeTabs />

      {/* 中间内容区 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左侧：预览和控制 */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* 预览区域 */}
          <div className="flex-1 min-h-0">
            <Preview mode={currentMode} isRecording={isRecording} onStopRecording={handleStopRecording} />
          </div>

          {/* 音频可视化（仅录音模式） */}
          {isAudioMode && (
            <div className="bg-gray-800 border-t border-gray-700">
              <AudioVisualizer isRecording={isRecording} />
            </div>
          )}

          {/* 设备选择 */}
          {(config.audio || config.camera) && !isRecording && (
            <div className="flex gap-4 px-4 py-2 bg-gray-800">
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
        </div>

        {/* 右侧：录制文件列表 */}
        <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col">
          <div className="px-4 py-3 border-b border-gray-700">
            <h2 className="text-sm font-medium text-gray-200">录制文件</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <RecordingList />
          </div>
        </div>
      </div>

      {/* 设置面板覆盖层 */}
      {isSettingsOpen && <Settings />}
    </div>
  )
}
