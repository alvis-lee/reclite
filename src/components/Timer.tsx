interface TimerProps {
  elapsed: number
}

function formatTime(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
}

export default function Timer({ elapsed }: TimerProps) {
  return (
    <span className="font-mono text-sm text-text/80">
      {formatTime(elapsed)}
    </span>
  )
}
