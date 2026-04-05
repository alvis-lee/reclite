import { useMemo } from 'react'
import { useAudioVisualizer } from '../hooks/useAudioVisualizer'

interface AudioVisualizerProps {
  isRecording: boolean
}

const BAR_COUNT = 20

export function AudioVisualizer({ isRecording }: AudioVisualizerProps) {
  const { isActive, volumeLevel, frequencyData } = useAudioVisualizer(isRecording)

  // 计算每个条形的高度
  const barHeights = useMemo(() => {
    if (!isActive || !frequencyData) {
      return Array(BAR_COUNT).fill(5)
    }

    const bars = []
    const step = Math.floor(frequencyData.length / BAR_COUNT)

    for (let i = 0; i < BAR_COUNT; i++) {
      const start = i * step
      let sum = 0
      for (let j = 0; j < step; j++) {
        sum += frequencyData[start + j] || 0
      }
      const average = sum / step
      // 将 0-255 映射到 5-100%
      const height = Math.max(5, Math.min(100, (average / 255) * 100 * 1.5))
      bars.push(height)
    }

    return bars
  }, [isActive, frequencyData])

  if (!isRecording) {
    return (
      <div className="h-16 flex items-center justify-center text-gray-400 text-sm">
        等待开始录制...
      </div>
    )
  }

  return (
    <div className="h-16 flex items-center justify-center gap-1 px-4">
      {barHeights.map((height, index) => (
        <div
          key={index}
          className="w-2 bg-gradient-to-t from-blue-500 to-cyan-400 rounded-full transition-all duration-75 ease-out"
          style={{
            height: `${height}%`,
            opacity: isActive ? 0.8 + (height / 100) * 0.2 : 0.3,
          }}
        />
      ))}
      {isActive && (
        <div className="ml-3 text-xs text-gray-500 min-w-[3rem]">
          {volumeLevel}%
        </div>
      )}
    </div>
  )
}
