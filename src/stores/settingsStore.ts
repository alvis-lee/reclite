import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsStore {
  savePath: string
  askSaveLocation: boolean
  isSettingsOpen: boolean

  setSavePath: (path: string) => void
  setAskSaveLocation: (v: boolean) => void
  toggleSettings: () => void
  closeSettings: () => void
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      savePath: '',
      askSaveLocation: false,
      isSettingsOpen: false,

      setSavePath: (path) => set({ savePath: path }),
      setAskSaveLocation: (v) => set({ askSaveLocation: v }),
      toggleSettings: () => set((s) => ({ isSettingsOpen: !s.isSettingsOpen })),
      closeSettings: () => set({ isSettingsOpen: false }),
    }),
    {
      name: 'reclite-settings',
      // isSettingsOpen 不需要持久化
      partialize: (state) => ({
        savePath: state.savePath,
        askSaveLocation: state.askSaveLocation,
      }),
    }
  )
)
