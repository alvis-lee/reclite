import { useEffect } from 'react'
import { X, FolderOpen } from 'lucide-react'
import { open } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import { useSettingsStore } from '../stores/settingsStore'

export default function Settings() {
  const savePath = useSettingsStore((s) => s.savePath)
  const setSavePath = useSettingsStore((s) => s.setSavePath)
  const closeSettings = useSettingsStore((s) => s.closeSettings)

  // 初始化时从后端获取保存路径
  useEffect(() => {
    invoke<string>('get_save_path').then((path) => {
      if (path) setSavePath(path)
    }).catch(console.error)
  }, [setSavePath])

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

  return (
    <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-xl shadow-2xl w-[400px] border border-gray-700">
        {/* 头部 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white">设置</h2>
          <button
            onClick={closeSettings}
            className="p-1 text-gray-400 hover:text-white transition-colors rounded hover:bg-gray-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 内容 */}
        <div className="px-5 py-4 space-y-5">
          {/* 保存路径 */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">默认保存路径</label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={savePath || 'C:\\Users\\...\\Videos\\RecLite'}
                className="flex-1 bg-gray-700 text-white text-sm rounded px-3 py-2 border border-gray-600"
              />
              <button
                onClick={handleBrowse}
                className="flex items-center gap-1 px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded border border-gray-600 transition-colors"
              >
                <FolderOpen className="w-4 h-4" />
                浏览
              </button>
            </div>
          </div>

          {/* 快捷键说明 */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">快捷键</label>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-300">开始/停止录制</span>
                <kbd className="px-2 py-0.5 bg-gray-700 rounded text-gray-400 text-xs">
                  Ctrl + Shift + R
                </kbd>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-300">暂停/恢复录制</span>
                <kbd className="px-2 py-0.5 bg-gray-700 rounded text-gray-400 text-xs">
                  Ctrl + Shift + P
                </kbd>
              </div>
            </div>
          </div>
        </div>

        {/* 底部 */}
        <div className="px-5 py-3 border-t border-gray-700">
          <button
            onClick={closeSettings}
            className="w-full py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}
