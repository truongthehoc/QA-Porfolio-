import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Language, PhotoItem } from '../data/portfolio'
import {
  createEmptyState,
  SYNC_CHANNEL_NAME,
} from '../services/portfolioStore'
import {
  apiClient,
  getAuthToken,
  setAuthToken,
  type ServerHealthStatus,
} from '../services/apiClient'
import type {
  AboutConfig,
  ActivityLog,
  AdminUser,
  BrandConfig,
  CategoryItem,
  ClearMockDataOptions,
  PortfolioState,
  SystemSettings,
} from '../types/cms'

interface PortfolioContextValue {
  state: PortfolioState
  currentUser: AdminUser | null
  isLoading: boolean
  hasLoadedFromServer: boolean
  serverHealth: ServerHealthStatus | null
  storageError: string | null
  clearStorageError: () => void
  refreshHealth: () => Promise<ServerHealthStatus | null>
  reloadFromServer: () => Promise<boolean>
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; message?: string }>
  logout: () => void
  recordVisit: (lang: Language) => void
  recordPhotoView: (photoId: string) => void
  addPhoto: (photo: PhotoItem) => void
  updatePhoto: (id: string, patch: Partial<PhotoItem>) => void
  deletePhoto: (id: string) => void
  movePhoto: (id: string, direction: 'up' | 'down') => void
  reorderBannerPhoto: (id: string, direction: 'up' | 'down') => void
  addCategory: (category: CategoryItem) => void
  updateCategory: (id: string, patch: Partial<CategoryItem>) => void
  deleteCategory: (id: string) => void
  updateBrand: (
    brand: BrandConfig,
    section?: ActivityLog['section']
  ) => Promise<boolean>
  updateAbout: (about: AboutConfig) => Promise<boolean>
  addUser: (user: Omit<AdminUser, 'id' | 'createdAt' | 'lastLogin'>) => void
  updateUser: (id: string, patch: Partial<AdminUser>) => void
  deleteUser: (id: string) => void
  updateSettings: (patch: Partial<SystemSettings>) => void
  exportBackupJson: () => Promise<string>
  importBackupJson: (
    jsonStr: string
  ) => Promise<{ ok: boolean; message: string }>
  clearMockData: (
    options: ClearMockDataOptions
  ) => Promise<{ ok: boolean; message: string }>
  resetToDefaults: () => void
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null)

function inferFaviconMime(url: string): string | null {
  const clean = url.split('?')[0].split('#')[0].toLowerCase()
  if (clean.endsWith('.svg')) return 'image/svg+xml'
  if (clean.endsWith('.ico')) return 'image/x-icon'
  if (clean.endsWith('.png')) return 'image/png'
  if (clean.endsWith('.webp')) return 'image/webp'
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg'
  return null
}

function syncDocumentFavicon(faviconSrc: string) {
  if (typeof document === 'undefined') return
  const trimmed = faviconSrc.trim()
  const head = document.head

  const existingDynamic = head.querySelectorAll('link[data-cms-favicon="true"]')
  if (!trimmed) {
    existingDynamic.forEach((node) => node.remove())
    return
  }

  const mime = inferFaviconMime(trimmed)
  const rels = ['icon', 'shortcut icon', 'apple-touch-icon'] as const

  rels.forEach((rel) => {
    let link = head.querySelector(
      `link[data-cms-favicon="true"][rel="${rel}"]`
    ) as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.rel = rel
      link.setAttribute('data-cms-favicon', 'true')
      head.appendChild(link)
    }
    if (mime && rel !== 'apple-touch-icon') {
      link.type = mime
    } else {
      link.removeAttribute('type')
    }
    link.href = trimmed
  })
}

function broadcastStateUpdated() {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME)
    channel.postMessage({ type: 'STATE_UPDATED', updatedAt: new Date().toISOString() })
    channel.close()
  } catch {
    // ignore
  }
}

export function PortfolioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PortfolioState>(() => createEmptyState())
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoadedFromServer, setHasLoadedFromServer] = useState(false)
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus | null>(
    null
  )
  const [storageError, setStorageError] = useState<string | null>(null)

  const refreshHealth = useCallback(async () => {
    try {
      const health = await apiClient.getHealth()
      setServerHealth(health)
      if (!health.dbConnected && health.error) {
        setStorageError(
          `Chưa kết nối được MySQL (${health.dbHost}:${health.dbPort}/${health.dbName}): ${health.error}`
        )
      }
      return health
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới API backend (http://127.0.0.1:3001).'
      setServerHealth(null)
      setStorageError(msg)
      return null
    }
  }, [])

  const reloadFromServer = useCallback(async (): Promise<boolean> => {
    try {
      const res = await apiClient.getPortfolio()
      setState(res.state)
      setCurrentUser(res.currentUser)
      setHasLoadedFromServer(true)
      if (!res.currentUser && getAuthToken()) {
        setAuthToken(null)
      }
      setStorageError(null)
      return true
    } catch (err) {
      setStorageError(
        err instanceof Error
          ? err.message
          : 'Không thể tải dữ liệu từ MySQL. Vui lòng kiểm tra máy chủ MySQL và file .env.'
      )
      return false
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Initial load from MySQL API + health check
  useEffect(() => {
    void reloadFromServer()
    void refreshHealth()
  }, [reloadFromServer, refreshHealth])

  // Real-time favicon synchronization on <head> for both Public & Admin pages
  useEffect(() => {
    syncDocumentFavicon(state.brand.faviconSrc || '')
  }, [state.brand.faviconSrc])

  // Real-time cross-tab synchronization (Admin tab <-> Public Portfolio tab)
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME)
    channel.onmessage = (event) => {
      if (event.data?.type === 'STATE_UPDATED') {
        void reloadFromServer()
      }
    }
    return () => channel.close()
  }, [reloadFromServer])

  const applyServerState = useCallback(
    (nextState: PortfolioState) => {
      setState(nextState)
      setCurrentUser((prev) =>
        prev
          ? nextState.users.find(
              (u) => u.id === prev.id && u.status === 'active'
            ) ?? prev
          : null
      )
      setStorageError(null)
      broadcastStateUpdated()
    },
    []
  )

  const runMutation = useCallback(
    async (
      task: () => Promise<{ ok: boolean; state: PortfolioState }>
    ): Promise<boolean> => {
      try {
        const res = await task()
        if (res.state) {
          applyServerState(res.state)
          setHasLoadedFromServer(true)
        }
        return true
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể lưu thay đổi vào MySQL.'
        setStorageError(msg)
        if (msg.includes('Phiên đăng nhập')) {
          setAuthToken(null)
          setCurrentUser(null)
        }
        return false
      }
    },
    [applyServerState]
  )

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await apiClient.login(email, password)
        setAuthToken(res.token)
        setCurrentUser(res.user)
        setState(res.state)
        setHasLoadedFromServer(true)
        setStorageError(null)
        void refreshHealth()
        return { ok: true }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error
              ? err.message
              : 'Đăng nhập thất bại. Vui lòng kiểm tra kết nối MySQL.',
        }
      }
    },
    [refreshHealth]
  )

  const logout = useCallback(() => {
    void apiClient.logout().catch(() => {})
    setAuthToken(null)
    setCurrentUser(null)
  }, [])

  const recordVisit = useCallback((lang: Language) => {
    void apiClient.recordVisit(lang).catch(() => {})
  }, [])

  const recordPhotoView = useCallback((photoId: string) => {
    void apiClient.recordPhotoView(photoId).catch(() => {})
  }, [])

  const addPhoto = useCallback(
    (photo: PhotoItem) => {
      void runMutation(() => apiClient.addPhoto(photo))
    },
    [runMutation]
  )

  const updatePhoto = useCallback(
    (id: string, patch: Partial<PhotoItem>) => {
      void runMutation(() => apiClient.updatePhoto(id, patch))
    },
    [runMutation]
  )

  const deletePhoto = useCallback(
    (id: string) => {
      void runMutation(() => apiClient.deletePhoto(id))
    },
    [runMutation]
  )

  const movePhoto = useCallback(
    (id: string, direction: 'up' | 'down') => {
      void runMutation(() => apiClient.movePhoto(id, direction))
    },
    [runMutation]
  )

  const reorderBannerPhoto = useCallback(
    (id: string, direction: 'up' | 'down') => {
      void runMutation(() => apiClient.reorderBannerPhoto(id, direction))
    },
    [runMutation]
  )

  const addCategory = useCallback(
    (category: CategoryItem) => {
      void runMutation(() => apiClient.addCategory(category))
    },
    [runMutation]
  )

  const updateCategory = useCallback(
    (id: string, patch: Partial<CategoryItem>) => {
      void runMutation(() => apiClient.updateCategory(id, patch))
    },
    [runMutation]
  )

  const deleteCategory = useCallback(
    (id: string) => {
      void runMutation(() => apiClient.deleteCategory(id))
    },
    [runMutation]
  )

  const updateBrand = useCallback(
    (brand: BrandConfig, section: ActivityLog['section'] = 'system') => {
      const sanitizedBrand: BrandConfig = {
        ...brand,
        name: brand.name.trim() || state.brand.name,
        monogram: brand.monogram.trim().toUpperCase(),
        faviconSrc: (brand.faviconSrc ?? '').trim(),
        copyrightYear: brand.copyrightYear.trim() || state.brand.copyrightYear,
      }
      return runMutation(() => apiClient.updateBrand(sanitizedBrand, section))
    },
    [runMutation, state.brand.name, state.brand.copyrightYear]
  )

  const updateAbout = useCallback(
    (about: AboutConfig) => {
      return runMutation(() => apiClient.updateAbout(about))
    },
    [runMutation]
  )

  const addUser = useCallback(
    (user: Omit<AdminUser, 'id' | 'createdAt' | 'lastLogin'>) => {
      void runMutation(() => apiClient.addUser(user))
    },
    [runMutation]
  )

  const updateUser = useCallback(
    (id: string, patch: Partial<AdminUser>) => {
      void runMutation(() => apiClient.updateUser(id, patch))
    },
    [runMutation]
  )

  const deleteUser = useCallback(
    (id: string) => {
      void runMutation(() => apiClient.deleteUser(id))
    },
    [runMutation]
  )

  const updateSettings = useCallback(
    (patch: Partial<SystemSettings>) => {
      void runMutation(() => apiClient.updateSettings(patch))
    },
    [runMutation]
  )

  const exportBackupJson = useCallback(async () => {
    const res = await apiClient.exportBackup()
    if (res.state) applyServerState(res.state)
    return JSON.stringify(res.backup, null, 2)
  }, [applyServerState])

  const importBackupJson = useCallback(
    async (jsonStr: string) => {
      try {
        const parsed = JSON.parse(jsonStr)
        const res = await apiClient.restoreBackup(parsed)
        if (res.state) applyServerState(res.state)
        void refreshHealth()
        return { ok: true, message: res.message }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error
              ? err.message
              : 'Không thể khôi phục từ file JSON.',
        }
      }
    },
    [applyServerState, refreshHealth]
  )

  const clearMockData = useCallback(
    async (options: ClearMockDataOptions) => {
      try {
        const res = await apiClient.clearMockData(options)
        if (res.state) applyServerState(res.state)
        void refreshHealth()
        return { ok: true, message: res.message }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể xóa dữ liệu mẫu trong MySQL.'
        setStorageError(message)
        return { ok: false, message }
      }
    },
    [applyServerState, refreshHealth]
  )

  const resetToDefaults = useCallback(() => {
    void runMutation(() => apiClient.resetToDefaults())
  }, [runMutation])

  return (
    <PortfolioContext.Provider
      value={{
        state,
        currentUser,
        isLoading,
        hasLoadedFromServer,
        serverHealth,
        storageError,
        clearStorageError: () => setStorageError(null),
        refreshHealth,
        reloadFromServer,
        login,
        logout,
        recordVisit,
        recordPhotoView,
        addPhoto,
        updatePhoto,
        deletePhoto,
        movePhoto,
        reorderBannerPhoto,
        addCategory,
        updateCategory,
        deleteCategory,
        updateBrand,
        updateAbout,
        addUser,
        updateUser,
        deleteUser,
        updateSettings,
        exportBackupJson,
        importBackupJson,
        clearMockData,
        resetToDefaults,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  )
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext)
  if (!ctx) {
    throw new Error('usePortfolio must be used inside PortfolioProvider')
  }
  return ctx
}
