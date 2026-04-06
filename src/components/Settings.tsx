import { useEffect } from 'react'
import { X, FolderOpen } from 'lucide-react'
import { open } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import { useSettingsStore } from '../stores/settingsStore'

export default function Settings() {
  const savePath = useSettingsStore((s) => s.savePath)
  const setSavePath = useSettingsStore((s) => s.setSavePath)
  const logDir = useSettingsStore((s) => s.logDir)
  const setLogDir = useSettingsStore((s) => s.setLogDir)
  const askSaveLocation = useSettingsStore((s) => s.askSaveLocation)
  const setAskSaveLocation = useSettingsStore((s) => s.setAskSaveLocation)
  const closeSettings = useSettingsStore((s) => s.closeSettings)

  useEffect(() => {
    invoke<string>('get_save_path').then((path) => {
      if (path) setSavePath(path)
    }).catch(console.error)

    invoke<string | null>('get_log_dir').then((dir) => {
      if (dir) setLogDir(dir)
    }).catch(console.error)

    invoke<boolean>('get_ask_save_location').then((v) => {
      setAskSaveLocation(v)
    }).catch(console.error)
  }, [setSavePath, setLogDir, setAskSaveLocation])

  const handleBrowse = async () => {
    const selected = await open({
      directory: true,
      multiple: false,
      title: '选择录制文件保存路径',
    })
    if (selected) {
      setSavePath(selected)
      await invoke('set_save_path', { path: selected })
    }
  }

  const handleLogDirBrowse = async () => {
    const selected = await open({
      directory: true,
      multiple: false,
      title: '选择日志文件存储路径',
    })
    if (selected) {
      setLogDir(selected)
      await invoke('set_log_dir', { path: selected })
    }
  }

  return (
    <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-surface rounded-xl shadow-2xl w-[400px] border border-border">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text">设置</h2>
          <button
            onClick={closeSettings}
            className="p-1 text-text/60 hover:text-text transition-colors rounded hover:bg-surface"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-5">
          <div>
            <label className="block text-sm text-text/60 mb-2">默认保存路径</label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={savePath || 'C:\\Users\\...\\Videos\\RecLite'}
                className="flex-1 bg-base text-text text-sm rounded px-3 py-2 border border-border"
              />
              <button
                onClick={handleBrowse}
                className="flex items-center gap-1 px-3 py-2 bg-base hover:bg-border text-text text-sm rounded border border-border transition-colors"
              >
                <FolderOpen className="w-4 h-4" />
                浏览
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm text-text/60 mb-2">日志存储目录</label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={logDir || '系统默认（%LocalAppData%\\...\\logs）'}
                className="flex-1 bg-base text-text text-sm rounded px-3 py-2 border border-border"
              />
              <button
                onClick={handleLogDirBrowse}
                className="flex items-center gap-1 px-3 py-2 bg-base hover:bg-border text-text text-sm rounded border border-border transition-colors"
              >
                <FolderOpen className="w-4 h-4" />
                浏览
              </button>
            </div>
            <p className="text-xs text-text/40 mt-1">更改后需重启应用生效</p>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm text-text/80">每次录制后询问保存位置</span>
                <p className="text-xs text-text/40 mt-0.5">启用后，录制完成时弹窗选择保存目录</p>
              </div>
              <button
                onClick={async () => {
                  const newValue = !askSaveLocation
                  setAskSaveLocation(newValue)
                  await invoke('set_ask_save_location', { value: newValue })
                }}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  askSaveLocation ? 'bg-cyan-500' : 'bg-border'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                    askSaveLocation ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm text-text/60 mb-2">快捷键</label>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-text/80">开始/停止录制</span>
                <kbd className="px-2 py-0.5 bg-base rounded text-text/60 text-xs">
                  Ctrl + Shift + R
                </kbd>
              </div>
              <div className="flex justify-between">
                <span className="text-text/80">暂停/恢复录制</span>
                <kbd className="px-2 py-0.5 bg-base rounded text-text/60 text-xs">
                  Ctrl + Shift + P
                </kbd>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-border">
          <button
            onClick={closeSettings}
            className="w-full py-2 bg-base hover:bg-border text-text text-sm rounded transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}
