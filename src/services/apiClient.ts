import type { Language, PhotoItem } from '../data/portfolio'
import type {
  AboutConfig,
  ActivityLog,
  AdminUser,
  BrandConfig,
  CategoryItem,
  ClearMockDataOptions,
  EquipmentType,
  PortfolioState,
  SystemSettings,
} from '../types/cms'

export const AUTH_TOKEN_KEY = 'qa-portfolio-admin-token-v1'

export interface ServerHealthStatus {
  ok: boolean
  dbConnected: boolean
  dbHost: string
  dbPort: number
  dbName: string
  photoCount: number
  userCount: number
  uploadDir: string
  uploadFileCount: number
  uploadTotalBytes: number
  error: string | null
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.sessionStorage.getItem(AUTH_TOKEN_KEY)
}

export function setAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return
  if (token) {
    window.sessionStorage.setItem(AUTH_TOKEN_KEY, token)
  } else {
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken()
  const headers = new Headers(options.headers)
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(path, { cache: 'no-store', ...options, headers })
  const data = (await res.json().catch(() => ({}))) as T & {
    ok?: boolean
    message?: string
  }

  if (!res.ok) {
    throw new Error(data.message || `Yêu cầu thất bại (HTTP ${res.status})`)
  }
  return data
}

export const apiClient = {
  getHealth(): Promise<ServerHealthStatus> {
    return apiFetch<ServerHealthStatus>('/api/health')
  },

  getPortfolio(): Promise<{
    ok: boolean
    state: PortfolioState
    currentUser: AdminUser | null
  }> {
    return apiFetch('/api/portfolio')
  },

  login(
    email: string,
    password: string
  ): Promise<{
    ok: boolean
    token: string
    user: AdminUser | null
    state: PortfolioState
    message?: string
  }> {
    return apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  logout(): Promise<{ ok: boolean }> {
    return apiFetch('/api/auth/logout', { method: 'POST' })
  },

  recordVisit(lang: Language): Promise<{ ok: boolean }> {
    return apiFetch('/api/analytics/visit', {
      method: 'POST',
      body: JSON.stringify({ lang }),
    })
  },

  recordPhotoView(photoId: string): Promise<{ ok: boolean }> {
    return apiFetch('/api/analytics/photo-view', {
      method: 'POST',
      body: JSON.stringify({ photoId }),
    })
  },

  uploadImageBlobs(
    displayBlob: Blob,
    thumbBlob: Blob,
    ext: 'webp' | 'jpeg'
  ): Promise<{ ok: boolean; src: string; thumbSrc?: string }> {
    const form = new FormData()
    const fileExt = ext === 'webp' ? 'webp' : 'jpg'
    form.append('display', displayBlob, `display.${fileExt}`)
    form.append('thumb', thumbBlob, `thumb.${fileExt}`)
    return apiFetch('/api/admin/upload', {
      method: 'POST',
      body: form,
    })
  },

  uploadFavicon(
    file: Blob,
    filename: string
  ): Promise<{ ok: boolean; src: string }> {
    const form = new FormData()
    form.append('favicon', file, filename)
    return apiFetch('/api/admin/upload-favicon', {
      method: 'POST',
      body: form,
    })
  },

  addPhoto(photo: PhotoItem): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/photos', {
      method: 'POST',
      body: JSON.stringify(photo),
    })
  },

  updatePhoto(
    id: string,
    patch: Partial<PhotoItem>
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/photos/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    })
  },

  deletePhoto(id: string): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/photos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  movePhoto(
    id: string,
    direction: 'up' | 'down'
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/photos/reorder', {
      method: 'POST',
      body: JSON.stringify({ id, direction }),
    })
  },

  reorderBannerPhoto(
    id: string,
    direction: 'up' | 'down'
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/photos/reorder-banner', {
      method: 'POST',
      body: JSON.stringify({ id, direction }),
    })
  },

  addCategory(
    category: CategoryItem
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(category),
    })
  },

  updateCategory(
    id: string,
    patch: Partial<CategoryItem>
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    })
  },

  deleteCategory(id: string): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  addEquipment(item: {
    type: EquipmentType
    name: string
  }): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/equipment', {
      method: 'POST',
      body: JSON.stringify(item),
    })
  },

  updateEquipment(
    id: string,
    patch: { name: string }
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/equipment/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    })
  },

  deleteEquipment(id: string): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/equipment/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  updateBrand(
    brand: BrandConfig,
    section: ActivityLog['section']
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/brand', {
      method: 'PUT',
      body: JSON.stringify({ brand, section }),
    })
  },

  updateAbout(
    about: AboutConfig
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/about', {
      method: 'PUT',
      body: JSON.stringify(about),
    })
  },

  updateSettings(
    patch: Partial<SystemSettings>
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    })
  },

  addUser(
    user: Omit<AdminUser, 'id' | 'createdAt' | 'lastLogin'>
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(user),
    })
  },

  updateUser(
    id: string,
    patch: Partial<AdminUser>
  ): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    })
  },

  deleteUser(id: string): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  exportBackup(): Promise<{
    ok: boolean
    backup: unknown
    state: PortfolioState
  }> {
    return apiFetch('/api/admin/backup')
  },

  restoreBackup(
    payload: unknown
  ): Promise<{ ok: boolean; message: string; state: PortfolioState }> {
    return apiFetch('/api/admin/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  clearMockData(
    options: ClearMockDataOptions
  ): Promise<{ ok: boolean; message: string; state: PortfolioState }> {
    return apiFetch('/api/admin/clear-mockdata', {
      method: 'POST',
      body: JSON.stringify(options),
    })
  },

  resetToDefaults(): Promise<{ ok: boolean; state: PortfolioState }> {
    return apiFetch('/api/admin/reset', { method: 'POST' })
  },
}
