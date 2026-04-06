import { useMemo } from 'react'
import { useAudioVisualizer } from '../hooks/useAudioVisualizer'

interface AudioVisualizerProps {
  isRecording: boolean
}

const BAR_COUNT = 20

export function AudioVisualizer({ isRecording }: AudioVisualizerProps) {
  const { isActive, volumeLevel, frequencyData } = useAudioVisualizer(isRecording)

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
      const height = Math.max(5, Math.min(100, (average / 255) * 100 * 1.5))
      bars.push(height)
    }

    return bars
  }, [isActive, frequencyData])

  if (!isRecording) {
    return (
      <div className="h-16 flex items-center justify-center text-text/60 text-sm">
        等待开始录制...
      </div>
    )
  }

  return (
    <div className="h-16 flex items-center justify-center gap-1 px-4">
      {barHeights.map((height, index) => (
        <div
          key={index}
          className="w-2 bg-gradient-to-t from-cyan-500 to-cyan-400 rounded-full transition-all duration-75 ease-out"
          style={{
            height: `${height}%`,
            opacity: isActive ? 0.8 + (height / 100) * 0.2 : 0.3,
          }}
        />
      ))}
      {isActive && (
        <div className="ml-3 text-xs text-text/40 min-w-[3rem]">
          {volumeLevel}%
        </div>
      )}
    </div>
  )
}
