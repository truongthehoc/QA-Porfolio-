import type {
  Language,
  LocalizedText,
  PhotoAspect,
  PhotoItem,
} from '../data/portfolio'
import type { ImageQualityPreset } from '../services/imageOptimizer'

export interface CategoryItem {
  id: string
  shortLabel: LocalizedText
  description: LocalizedText
  visible: boolean
  isSystem?: boolean
}

export type EquipmentType = 'camera' | 'lens'

export interface EquipmentItem {
  id: string
  type: EquipmentType
  name: string
}

export interface BrandConfig {
  name: string
  monogram: string
  faviconSrc: string
  pageTitle: LocalizedText
  tagline: LocalizedText
  location: LocalizedText
  email: string
  phone: string
  instagram: string
  instagramHandle: string
  facebook: string
  copyrightYear: string
}

export interface AboutStat {
  value: number
  suffix: string
  label: LocalizedText
  enabled?: boolean
}

export interface AboutConfig {
  eyebrow: LocalizedText
  headingLead: LocalizedText
  headingAccent: LocalizedText
  portraitSrc: string
  paragraphs: {
    vi: string[]
    en: string[]
  }
  stats: AboutStat[]
}

export type AdminRole = 'owner' | 'editor' | 'viewer'

export interface AdminUser {
  id: string
  name: string
  email: string
  password: string
  role: AdminRole
  status: 'active' | 'inactive'
  lastLogin: string
  createdAt: string
}

export interface SystemSettings {
  defaultLanguage: Language
  bannerIntervalMs: number
  enableAutonomousMotion: boolean
  trackAnalytics: boolean
  imageQualityPreset: ImageQualityPreset
  apiEndpoint: string
  storageDriver: 'mysql' | 'browser-sync' | 'supabase-ready'
  lastBackupAt: string | null
}

export interface DailyVisitPoint {
  date: string // YYYY-MM-DD
  label: string // DD/MM
  visits: number
  photoViews: number
}

export interface AnalyticsState {
  totalVisits: number
  totalPhotoViews: number
  langBreakdown: { vi: number; en: number }
  photoViewsById: Record<string, number>
  daily: DailyVisitPoint[]
}

export interface ActivityLog {
  id: string
  timestamp: string
  actor: string
  action: string
  section:
    | 'banner'
    | 'works'
    | 'categories'
    | 'equipment'
    | 'about'
    | 'users'
    | 'system'
    | 'auth'
}

export interface PortfolioState {
  version: number
  updatedAt: string
  brand: BrandConfig
  about: AboutConfig
  categories: CategoryItem[]
  equipment: EquipmentItem[]
  photos: PhotoItem[]
  users: AdminUser[]
  settings: SystemSettings
  analytics: AnalyticsState
  activityLogs: ActivityLog[]
}

export type AdminTabId =
  | 'dashboard'
  | 'banner'
  | 'works'
  | 'categories'
  | 'equipment'
  | 'about'
  | 'users'
  | 'system'
  | 'mockdata'

export interface ClearMockDataOptions {
  removeSamplePhotos: boolean
  resetAnalytics: boolean
  removeDemoUsers: boolean
  clearActivityLogs: boolean
  clearSamplePortrait: boolean
}

export type DynamicPhotoItem = Omit<PhotoItem, 'category'> & {
  category: string
  aspect: PhotoAspect
}
