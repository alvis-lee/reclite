import { useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { useRecordingStore } from '../stores/recordingStore'
import { AudioPlayer } from './AudioPlayer'
import type { RecordingFile } from '../types'

export function RecordingList() {
  const recordingFiles = useRecordingStore((s) => s.recordingFiles)
  const currentPlayingFile = useRecordingStore((s) => s.currentPlayingFile)
  const setCurrentPlayingFile = useRecordingStore((s) => s.setCurrentPlayingFile)
  const removeRecordingFile = useRecordingStore((s) => s.removeRecordingFile)
  const renameRecordingFile = useRecordingStore((s) => s.renameRecordingFile)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp)
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`
  }

  const handlePlay = (file: RecordingFile) => {
    setCurrentPlayingFile(file)
  }

  const handleDelete = async (file: RecordingFile) => {
    if (!confirm(`确定要删除 "${file.fileName}" 吗？`)) return

    try {
      await invoke('delete_file', { path: file.filePath })
      removeRecordingFile(file.id)
    } catch (error) {
      console.error('[RecordingList] 删除文件失败:', error)
      alert('删除文件失败')
    }
  }

  const handleRename = (file: RecordingFile) => {
    setEditingId(file.id)
    setEditName(file.fileName.replace(/\.[^/.]+$/, ''))
  }

  const handleRenameSubmit = async (file: RecordingFile) => {
    if (!editName.trim() || editName.trim() === file.fileName.replace(/\.[^/.]+$/, '')) {
      setEditingId(null)
      return
    }

    const extension = file.fileName.match(/\.[^/.]+$/)?.[0] || ''
    const newFileName = `${editName.trim()}${extension}`

    try {
      const newPath = await invoke<string>('rename_file', {
        path: file.filePath,
        newName: newFileName,
      })
      renameRecordingFile(file.id, newFileName)
      // 更新文件路径
      const updatedFile = { ...file, filePath: newPath, fileName: newFileName }
      if (currentPlayingFile?.id === file.id) {
        setCurrentPlayingFile(updatedFile)
      }
    } catch (error) {
      console.error('[RecordingList] 重命名文件失败:', error)
      alert('重命名文件失败')
    }

    setEditingId(null)
  }

  if (recordingFiles.length === 0) {
    return (
      <div className="bg-gray-50 rounded-lg p-8 text-center">
        <div className="text-gray-400 mb-2">
          <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
        </div>
        <p className="text-gray-500 text-sm">暂无录制文件</p>
        <p className="text-gray-400 text-xs mt-1">开始录制后，文件将显示在这里</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <AudioPlayer file={currentPlayingFile} />

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-700">
          本次录制 ({recordingFiles.length} 个文件)
        </div>

        <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto">
          {recordingFiles.map((file) => (
            <div
              key={file.id}
              className={`px-4 py-3 hover:bg-gray-50 transition-colors ${
                currentPlayingFile?.id === file.id ? 'bg-blue-50' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                {/* 播放按钮 */}
                <button
                  onClick={() => handlePlay(file)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                    currentPlayingFile?.id === file.id
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>

                {/* 文件信息 */}
                <div className="flex-1 min-w-0">
                  {editingId === file.id ? (
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onBlur={() => handleRenameSubmit(file)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameSubmit(file)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      autoFocus
                      className="w-full text-sm border border-blue-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  ) : (
                    <div
                      onClick={() => handleRename(file)}
                      className="text-sm font-medium text-gray-800 truncate cursor-pointer hover:text-blue-600"
                      title="点击重命名"
                    >
                      {file.fileName}
                    </div>
                  )}
                  <div className="text-xs text-gray-500 flex gap-2">
                    <span>{formatTime(file.duration)}</span>
                    <span>·</span>
                    <span>{formatFileSize(file.size)}</span>
                    <span>·</span>
                    <span>{formatDate(file.createdAt)}</span>
                  </div>
                </div>

                {/* 操作按钮 */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleRename(file)}
                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                    title="重命名"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDelete(file)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                    title="删除"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
