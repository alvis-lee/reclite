// 6 种录制模式
export type RecordingMode =
  | 'audio-only'
  | 'screen-only'
  | 'camera-only'
  | 'screen-audio'
  | 'camera-audio'
  | 'screen-camera-audio'

// 录制状态
export type RecordingState = 'idle' | 'recording' | 'paused' | 'saving'

// 设备信息
export interface Device {
  name: string
  id: string
}

// 显示器信息
export interface DisplayDevice {
  id: string
  name: string
  x: number
  y: number
  width: number
  height: number
  isPrimary: boolean
}

// 录制启动参数
export interface RecordingOptions {
  mode: RecordingMode
  audioDevice?: string
  videoDevice?: string
  display?: DisplayDevice
}

// 录制保存结果
export interface RecordingResult {
  path: string
  filename: string
  sizeBytes: number
}

// 录制文件信息（仅当前会话有效）
export interface RecordingFile {
  id: string
  fileName: string
  filePath: string
  duration: number
  size: number
  createdAt: number
  mode: RecordingMode
}

// 模式配置：各模式是否需要音频/视频/屏幕
export interface ModeConfig {
  screen: boolean
  camera: boolean
  audio: boolean
  outputFormat: 'mp4' | 'mp3'
}

// 模式配置映射
export const MODE_CONFIG: Record<RecordingMode, ModeConfig> = {
  'audio-only': { screen: false, camera: false, audio: true, outputFormat: 'mp3' },
  'screen-only': { screen: true, camera: false, audio: false, outputFormat: 'mp4' },
  'camera-only': { screen: false, camera: true, audio: false, outputFormat: 'mp4' },
  'screen-audio': { screen: true, camera: false, audio: true, outputFormat: 'mp4' },
  'camera-audio': { screen: false, camera: true, audio: true, outputFormat: 'mp4' },
  'screen-camera-audio': { screen: true, camera: true, audio: true, outputFormat: 'mp4' },
}

// 模式显示名称
export const MODE_LABELS: Record<RecordingMode, string> = {
  'audio-only': '仅录音',
  'screen-only': '仅录屏',
  'camera-only': '仅摄像头',
  'screen-audio': '录屏+录音',
  'camera-audio': '摄像头+录音',
  'screen-camera-audio': '全部',
}
