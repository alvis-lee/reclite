import { useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { useRecordingStore } from '../stores/recordingStore'
import type { Device } from '../types'

export function useDevices() {
  const setAudioDevices = useRecordingStore((s) => s.setAudioDevices)
  const setVideoDevices = useRecordingStore((s) => s.setVideoDevices)

  async function fetchDevices() {
    try {
      const audioDevices = await invoke<Device[]>('list_audio_devices')
      const videoDevices = await invoke<Device[]>('list_video_devices')
      setAudioDevices(audioDevices)
      setVideoDevices(videoDevices)
    } catch (e) {
      console.error('获取设备列表失败:', e)
    }
  }

  useEffect(() => {
    fetchDevices()
  }, [])

  return { refreshDevices: fetchDevices }
}
