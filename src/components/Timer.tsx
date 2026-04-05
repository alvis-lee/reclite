interface TimerProps {
  elapsed: number
}

// 将秒数格式化为 HH:MM:SS
function formatTime(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
}

export default function Timer({ elapsed }: TimerProps) {
  return (
    <span className="font-mono text-sm text-gray-300">
      {formatTime(elapsed)}
    </span>
  )
}
