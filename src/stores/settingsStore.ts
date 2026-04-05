import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsStore {
  savePath: string
  logDir: string
  askSaveLocation: boolean
  isSettingsOpen: boolean

  setSavePath: (path: string) => void
  setLogDir: (path: string) => void
  setAskSaveLocation: (v: boolean) => void
  toggleSettings: () => void
  closeSettings: () => void
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      savePath: '',
      logDir: '',
      askSaveLocation: false,
      isSettingsOpen: false,

      setSavePath: (path) => set({ savePath: path }),
      setLogDir: (path) => set({ logDir: path }),
      setAskSaveLocation: (v) => set({ askSaveLocation: v }),
      toggleSettings: () => set((s) => ({ isSettingsOpen: !s.isSettingsOpen })),
      closeSettings: () => set({ isSettingsOpen: false }),
    }),
    {
      name: 'reclite-settings',
      partialize: (state) => ({
        savePath: state.savePath,
        logDir: state.logDir,
        askSaveLocation: state.askSaveLocation,
      }),
    }
  )
)
