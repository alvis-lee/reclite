import { useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { useRecordingStore } from '../stores/recordingStore'
import type { Device, DisplayDevice } from '../types'

export function useDevices() {
  const setAudioDevices = useRecordingStore((s) => s.setAudioDevices)
  const setVideoDevices = useRecordingStore((s) => s.setVideoDevices)
  const setDisplays = useRecordingStore((s) => s.setDisplays)

  async function fetchDevices() {
    try {
      const [audioDevices, videoDevices, displays] = await Promise.all([
        invoke<Device[]>('list_audio_devices'),
        invoke<Device[]>('list_video_devices'),
        invoke<DisplayDevice[]>('list_displays'),
      ])
      setAudioDevices(audioDevices)
      setVideoDevices(videoDevices)
      setDisplays(displays)
    } catch (e) {
      console.error('获取设备列表失败:', e)
    }
  }

  useEffect(() => {
    fetchDevices()
  }, [])

  return { refreshDevices: fetchDevices }
}
