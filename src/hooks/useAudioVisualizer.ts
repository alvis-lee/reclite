import { useEffect, useRef, useState, useCallback } from 'react'

interface AudioVisualizerState {
  isActive: boolean
  volumeLevel: number
  frequencyData: Uint8Array | null
}

export function useAudioVisualizer(isRecording: boolean) {
  const [state, setState] = useState<AudioVisualizerState>({
    isActive: false,
    volumeLevel: 0,
    frequencyData: null,
  })

  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const isCleaningUpRef = useRef(false)

  const cleanup = useCallback(() => {
    if (isCleaningUpRef.current) return
    isCleaningUpRef.current = true

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop())
      mediaStreamRef.current = null
    }

    if (analyserRef.current) {
      analyserRef.current.disconnect()
      analyserRef.current = null
    }

    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close()
      audioContextRef.current = null
    }

    setState({
      isActive: false,
      volumeLevel: 0,
      frequencyData: null,
    })

    isCleaningUpRef.current = false
  }, [])

  useEffect(() => {
    if (!isRecording) {
      cleanup()
      return
    }

    let isMounted = true

    async function startVisualization() {
      try {
        // 获取音频流
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        })

        if (!isMounted) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        mediaStreamRef.current = stream

        // 创建音频上下文
        const audioContext = new AudioContext()
        audioContextRef.current = audioContext

        // 创建分析器
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 256
        analyser.smoothingTimeConstant = 0.8
        analyserRef.current = analyser

        // 连接音频源
        const source = audioContext.createMediaStreamSource(stream)
        source.connect(analyser)

        // 开始分析
        const bufferLength = analyser.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)

        const analyze = () => {
          if (!isMounted || !analyserRef.current) return

          analyserRef.current.getByteFrequencyData(dataArray)

          // 计算音量级别 (0-100)
          const average = dataArray.reduce((a, b) => a + b, 0) / bufferLength
          const volume = Math.min(100, (average / 255) * 100 * 2)

          setState({
            isActive: true,
            volumeLevel: Math.round(volume),
            frequencyData: new Uint8Array(dataArray),
          })

          animationFrameRef.current = requestAnimationFrame(analyze)
        }

        analyze()
      } catch (error) {
        console.error('[useAudioVisualizer] 启动音频可视化失败:', error)
        setState({
          isActive: false,
          volumeLevel: 0,
          frequencyData: null,
        })
      }
    }

    startVisualization()

    return () => {
      isMounted = false
      cleanup()
    }
  }, [isRecording, cleanup])

  return state
}
