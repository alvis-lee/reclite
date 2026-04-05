import type { Device } from '../types'

interface DeviceSelectorProps {
  label: string
  devices: Device[]
  selected: string | null
  onChange: (name: string | null) => void
  disabled?: boolean
}

export default function DeviceSelector({
  label,
  devices,
  selected,
  onChange,
  disabled = false,
}: DeviceSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm text-gray-400 whitespace-nowrap">{label}:</label>
      <select
        className="flex-1 bg-gray-700 text-white text-sm rounded px-2 py-1 border border-gray-600 focus:border-blue-500 focus:outline-none"
        value={selected ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={disabled || devices.length === 0}
      >
        {devices.length === 0 && (
          <option value="">未检测到设备</option>
        )}
        {devices.map((d) => (
          <option key={d.id} value={d.name}>
            {d.name}
          </option>
        ))}
      </select>
    </div>
  )
}
