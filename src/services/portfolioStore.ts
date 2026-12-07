import {
  ABOUT,
  BRAND,
  CATEGORIES,
  PHOTOS,
  type Language,
} from '../data/portfolio'
import type {
  DailyVisitPoint,
  EquipmentItem,
  PortfolioState,
} from '../types/cms'

export function extractEquipmentFromPhotos(
  photos: { camera?: string; lens?: string }[]
): EquipmentItem[] {
  const items: EquipmentItem[] = []
  const seenCameras = new Set<string>()
  const seenLenses = new Set<string>()
  let camIdx = 1
  let lensIdx = 1

  for (const p of photos) {
    const cam = (p.camera ?? '').trim()
    if (cam && !seenCameras.has(cam.toLowerCase())) {
      seenCameras.add(cam.toLowerCase())
      items.push({ id: `eq-cam-${camIdx++}`, type: 'camera', name: cam })
    }
    const lens = (p.lens ?? '').trim()
    if (lens && !seenLenses.has(lens.toLowerCase())) {
      seenLenses.add(lens.toLowerCase())
      items.push({ id: `eq-lens-${lensIdx++}`, type: 'lens', name: lens })
    }
  }
  return items
}

export const STORAGE_STATE_KEY = 'qa-portfolio-cms-state-v1'
export const STORAGE_SESSION_KEY = 'qa-portfolio-admin-session-v1'
export const SYNC_CHANNEL_NAME = 'qa-portfolio-cms-sync'

/**
 * Generates 14 days of realistic baseline analytics so the Dashboard chart
 * is immediately meaningful while still incrementing live on real visits.
 */
function buildInitialDailyAnalytics(): DailyVisitPoint[] {
  const baseVisits = [64, 78, 72, 95, 118, 134, 108, 92, 115, 129, 146, 162, 154, 178]
  const baseViews = [180, 215, 198, 274, 342, 410, 312, 268, 330, 385, 428, 495, 462, 520]
  const today = new Date()

  return baseVisits.map((visits, idx) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (baseVisits.length - 1 - idx))
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return {
      date: `${yyyy}-${mm}-${dd}`,
      label: `${dd}/${mm}`,
      visits,
      photoViews: baseViews[idx],
    }
  })
}

export function createEmptyState(): PortfolioState {
  return {
    version: 2,
    updatedAt: '',
    brand: {
      name: '',
      monogram: '',
      faviconSrc: '',
      pageTitle: { vi: '', en: '' },
      tagline: { vi: '', en: '' },
      location: { vi: '', en: '' },
      email: '',
      phone: '',
      instagram: '',
      instagramHandle: '',
      facebook: '',
      copyrightYear: String(new Date().getFullYear()),
    },
    about: {
      eyebrow: { vi: '', en: '' },
      headingLead: { vi: '', en: '' },
      headingAccent: { vi: '', en: '' },
      portraitSrc: '',
      paragraphs: { vi: [], en: [] },
      stats: [],
    },
    categories: [],
    equipment: [],
    photos: [],
    users: [],
    settings: {
      defaultLanguage: 'vi',
      bannerIntervalMs: 5600,
      enableAutonomousMotion: true,
      trackAnalytics: true,
      imageQualityPreset: 'balanced',
      apiEndpoint: '',
      storageDriver: 'mysql',
      lastBackupAt: null,
    },
    analytics: {
      totalVisits: 0,
      totalPhotoViews: 0,
      langBreakdown: { vi: 0, en: 0 },
      photoViewsById: {},
      daily: [],
    },
    activityLogs: [],
  }
}

export function createDefaultState(): PortfolioState {
  const daily = buildInitialDailyAnalytics()
  const nowIso = new Date().toISOString()

  const photoViewsById: Record<string, number> = {
    'p-01': 428,
    's-01': 392,
    'b-01': 465,
    'p-03': 314,
    's-02': 386,
    'b-02': 352,
    'p-02': 248,
    's-03': 294,
    'b-03': 331,
    'p-04': 219,
    's-04': 276,
    'b-04': 305,
  }

  return {
    version: 1,
    updatedAt: nowIso,
    brand: { ...BRAND },
    about: {
      eyebrow: { ...ABOUT.eyebrow },
      headingLead: { ...ABOUT.headingLead },
      headingAccent: { ...ABOUT.headingAccent },
      portraitSrc: ABOUT.portraitSrc,
      paragraphs: {
        vi: [...ABOUT.paragraphs.vi],
        en: [...ABOUT.paragraphs.en],
      },
      stats: ABOUT.stats.map((s) => ({
        ...s,
        label: { ...s.label },
        enabled: s.enabled !== false,
      })),
    },
    categories: CATEGORIES.map((c) => ({
      id: c.id,
      shortLabel: { ...c.shortLabel },
      description: { ...c.description },
      visible: true,
      isSystem: c.id === 'all',
    })),
    equipment: extractEquipmentFromPhotos(PHOTOS),
    photos: PHOTOS.map((p) => ({
      ...p,
      title: { ...p.title },
      location: { ...p.location },
      story: { ...p.story },
    })),
    users: [
      {
        id: 'u-owner',
        name: 'Quang Anh',
        email: 'admin@quanganh.photo',
        password: 'admin123',
        role: 'owner',
        status: 'active',
        lastLogin: nowIso,
        createdAt: '2026-01-10T08:00:00.000Z',
      },
      {
        id: 'u-editor',
        name: 'Minh Thư (Curator)',
        email: 'editor@quanganh.photo',
        password: 'editor123',
        role: 'editor',
        status: 'active',
        lastLogin: '2026-12-01T14:20:00.000Z',
        createdAt: '2026-06-15T09:30:00.000Z',
      },
    ],
    settings: {
      defaultLanguage: 'vi',
      bannerIntervalMs: 5600,
      enableAutonomousMotion: true,
      trackAnalytics: true,
      imageQualityPreset: 'balanced',
      apiEndpoint: '',
      storageDriver: 'browser-sync',
      lastBackupAt: null,
    },
    analytics: {
      totalVisits: daily.reduce((sum, item) => sum + item.visits, 0) + 1240,
      totalPhotoViews: Object.values(photoViewsById).reduce((a, b) => a + b, 0),
      langBreakdown: { vi: 68, en: 32 },
      photoViewsById,
      daily,
    },
    activityLogs: [
      {
        id: 'log-1',
        timestamp: nowIso,
        actor: 'Quang Anh',
        action: 'Khởi tạo không gian quản trị Studio CMS',
        section: 'system',
      },
    ],
  }
}

/**
 * Clean repository abstraction — currently backed by browser localStorage + BroadcastChannel
 * for instant real-time cross-tab sync, designed to swap seamlessly to Supabase / REST API.
 */
export const portfolioRepository = {
  load(): PortfolioState {
    if (typeof window === 'undefined') return createDefaultState()
    try {
      const raw = window.localStorage.getItem(STORAGE_STATE_KEY)
      if (!raw) return createDefaultState()
      const parsed = JSON.parse(raw) as Partial<PortfolioState>
      const fallback = createDefaultState()
      return {
        ...fallback,
        ...parsed,
        brand: { ...fallback.brand, ...parsed.brand },
        about: {
          ...fallback.about,
          ...parsed.about,
          stats: Array.isArray(parsed.about?.stats)
            ? parsed.about.stats.map((s) => ({
                ...s,
                enabled: s.enabled !== false,
              }))
            : fallback.about.stats,
        },
        settings: { ...fallback.settings, ...parsed.settings },
        analytics: { ...fallback.analytics, ...parsed.analytics },
        categories:
          Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : fallback.categories,
        equipment: Array.isArray(parsed.equipment)
          ? parsed.equipment
          : extractEquipmentFromPhotos(
              Array.isArray(parsed.photos) ? parsed.photos : fallback.photos
            ),
        photos: Array.isArray(parsed.photos) ? parsed.photos : fallback.photos,
        users:
          Array.isArray(parsed.users) && parsed.users.length > 0
            ? parsed.users
            : fallback.users,
        activityLogs: Array.isArray(parsed.activityLogs)
          ? parsed.activityLogs
          : fallback.activityLogs,
      }
    } catch {
      return createDefaultState()
    }
  },

  save(state: PortfolioState): { ok: boolean; error?: string } {
    if (typeof window === 'undefined') return { ok: true }
    try {
      const serialized = JSON.stringify(state)
      window.localStorage.setItem(STORAGE_STATE_KEY, serialized)
      if ('BroadcastChannel' in window) {
        const channel = new BroadcastChannel(SYNC_CHANNEL_NAME)
        channel.postMessage({ type: 'STATE_UPDATED', updatedAt: state.updatedAt })
        channel.close()
      }
      return { ok: true }
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Vượt quá dung lượng lưu trữ cục bộ của trình duyệt.',
      }
    }
  },

  getStorageUsageBytes(): number {
    if (typeof window === 'undefined') return 0
    const raw = window.localStorage.getItem(STORAGE_STATE_KEY) || ''
    return new Blob([raw]).size
  },
}

export function getTodayDateStr(): { date: string; label: string } {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return { date: `${yyyy}-${mm}-${dd}`, label: `${dd}/${mm}` }
}

export function getInitialLanguage(defaultLang: Language): Language {
  if (typeof window === 'undefined') return defaultLang
  const saved = window.localStorage.getItem('qa-portfolio-lang')
  if (saved === 'vi' || saved === 'en') return saved
  return defaultLang
}
