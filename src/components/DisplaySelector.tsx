import type { DisplayDevice } from '../types'

interface DisplaySelectorProps {
  displays: DisplayDevice[]
  selected: DisplayDevice | null
  onChange: (display: DisplayDevice | null) => void
  disabled?: boolean
}

export default function DisplaySelector({
  displays,
  selected,
  onChange,
  disabled = false,
}: DisplaySelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm text-text/60 whitespace-nowrap">显示器:</label>
      <select
        className="flex-1 bg-base text-text text-sm rounded px-2 py-1 border border-border focus:border-cyan-500 focus:outline-none min-w-[140px]"
        value={selected?.id ?? ''}
        onChange={(e) => {
          const display = displays.find((d) => d.id === e.target.value)
          onChange(display ?? null)
        }}
        disabled={disabled || displays.length === 0}
      >
        {displays.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name} ({d.width}x{d.height})
          </option>
        ))}
      </select>
    </div>
  )
}
