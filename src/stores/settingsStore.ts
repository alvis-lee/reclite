import { create } from 'zustand'

interface SettingsStore {
  savePath: string
  isSettingsOpen: boolean

  setSavePath: (path: string) => void
  toggleSettings: () => void
  closeSettings: () => void
}

export const useSettingsStore = create<SettingsStore>()((set) => ({
  savePath: '',
  isSettingsOpen: false,

  setSavePath: (path) => set({ savePath: path }),
  toggleSettings: () => set((s) => ({ isSettingsOpen: !s.isSettingsOpen })),
  closeSettings: () => set({ isSettingsOpen: false }),
}))
