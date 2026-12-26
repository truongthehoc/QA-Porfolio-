import { useMemo, useState, useEffect, useRef, lazy, Suspense } from 'react'
import { MotionConfig } from 'framer-motion'
import {
  type Language,
  type PhotoCategory,
  type PhotoItem,
} from './data/portfolio'
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext'
import { getInitialLanguage } from './services/portfolioStore'
import { Navbar } from './components/Navbar'
import { HeroExhibition } from './components/HeroExhibition'
import { AboutSection } from './components/AboutSection'
import { AutonomousGallery } from './components/AutonomousGallery'
import { Footer } from './components/Footer'
import { LightboxModal } from './components/LightboxModal'
import { preloadImages } from './components/SmartImage'

const AdminApp = lazy(() =>
  import('./admin/AdminApp').then((m) => ({ default: m.AdminApp }))
)

const STORAGE_LANG_KEY = 'qa-portfolio-lang'

function isAdminRoute(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.location.pathname.startsWith('/admin') ||
    window.location.hash.startsWith('#/admin')
  )
}

function PublicPortfolio() {
  const { state, hasLoadedFromServer, recordVisit, recordPhotoView } =
    usePortfolio()

  const [lang, setLang] = useState<Language>(() =>
    getInitialLanguage(state.settings.defaultLanguage)
  )
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [activeCategory, setActiveCategory] = useState<PhotoCategory>('all')
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null)
  const [lightboxAutoPlay, setLightboxAutoPlay] = useState(false)
  const visitRecordedRef = useRef(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    if (window.location.hash === '#trien-lam') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      )
    }
  }, [])

  // Record a real visit once per page session
  useEffect(() => {
    if (visitRecordedRef.current) return
    visitRecordedRef.current = true
    recordVisit(lang)
  }, [recordVisit, lang])

  useEffect(() => {
    document.documentElement.lang = lang
    const resolvedTitle = state.brand.pageTitle[lang] || state.brand.name
    if (resolvedTitle) {
      document.title = resolvedTitle
    } else if (hasLoadedFromServer) {
      document.title = 'Photography Portfolio'
    }
    window.localStorage.setItem(STORAGE_LANG_KEY, lang)
    document.cookie = `${STORAGE_LANG_KEY}=${lang}; path=/; max-age=31536000; SameSite=Lax`
  }, [lang, hasLoadedFromServer, state.brand.name, state.brand.pageTitle])

  // Warm browser image cache in the background after initial LCP hero priority
  useEffect(() => {
    if (!hasLoadedFromServer) return
    const timer = window.setTimeout(() => {
      const urls: (string | undefined)[] = [
        state.about.portraitSrc,
        ...state.photos.map((p) => p.thumbSrc ?? p.src),
      ]
      preloadImages(urls)
    }, 150)
    return () => window.clearTimeout(timer)
  }, [hasLoadedFromServer, state.about.portraitSrc, state.photos])

  const isMotionPlaying =
    state.settings.enableAutonomousMotion && !prefersReducedMotion

  const bannerPhotos = useMemo(() => {
    const allowedIds = new Set(
      state.categories
        .filter((c) => c.visible || c.id === 'all')
        .map((c) => c.id)
    )
    const visible = state.photos.filter((p) => allowedIds.has(p.category))
    return visible.length > 0 ? visible : state.photos
  }, [state.photos, state.categories])

  const selectedPhoto = useMemo(
    () => state.photos.find((p) => p.id === selectedPhotoId) ?? null,
    [state.photos, selectedPhotoId]
  )

  const openLightbox = (photo: PhotoItem, autoPlay = false) => {
    setLightboxAutoPlay(autoPlay)
    setSelectedPhotoId(photo.id)
    recordPhotoView(photo.id)
  }

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <Navbar
        lang={lang}
        onToggleLanguage={() =>
          setLang((prev) => (prev === 'vi' ? 'en' : 'vi'))
        }
      />

      <main>
        {/* 1. Banner — Full-Width Dynamic Mirror Album Stage */}
        <HeroExhibition
          photos={bannerPhotos}
          lang={lang}
          isMotionPlaying={isMotionPlaying}
          onSelectPhoto={(photo, autoPlay = false) =>
            openLightbox(photo, autoPlay)
          }
        />

        {/* 2. Works — Dynamic Living Album (Auto Flow, Album Pages & Grid) */}
        <AutonomousGallery
          photos={state.photos}
          lang={lang}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          isMotionPlaying={isMotionPlaying}
          onSelectPhoto={openLightbox}
        />

        {/* 3. About — Circular Portrait, Bio & Stats */}
        <AboutSection lang={lang} isMotionPlaying={isMotionPlaying} />
      </main>

      <Footer
        lang={lang}
        latestPhotos={state.photos}
        onSelectPhoto={(photo) => openLightbox(photo, false)}
      />

      <LightboxModal
        photos={state.photos}
        lang={lang}
        activePhoto={selectedPhoto}
        initialAutoPlay={lightboxAutoPlay}
        onClose={() => {
          setSelectedPhotoId(null)
          setLightboxAutoPlay(false)
        }}
        onSelectPhoto={(photo) => {
          setSelectedPhotoId(photo.id)
          recordPhotoView(photo.id)
        }}
      />
    </div>
  )
}

function AppRouter() {
  const { isLoading, hasLoadedFromServer, storageError, reloadFromServer } =
    usePortfolio()
  const [adminView, setAdminView] = useState<boolean>(() => isAdminRoute())
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    const syncRoute = () => setAdminView(isAdminRoute())
    window.addEventListener('popstate', syncRoute)
    window.addEventListener('hashchange', syncRoute)
    return () => {
      window.removeEventListener('popstate', syncRoute)
      window.removeEventListener('hashchange', syncRoute)
    }
  }, [])

  const navigateTo = (path: '/' | '/admin') => {
    window.history.pushState({}, '', path)
    setAdminView(path === '/admin')
    window.scrollTo({ top: 0 })
  }

  if (adminView) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#212428] text-[12px] font-medium tracking-[0.2em] text-[#DFB76C] uppercase">
            Đang tải Studio CMS...
          </div>
        }
      >
        <AdminApp onBackToSite={() => navigateTo('/')} />
      </Suspense>
    )
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#181A1D] text-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[#C48F56]" />
        <p className="mt-4 text-[11px] font-medium tracking-[0.22em] text-white/60 uppercase">
          Đang tải dữ liệu...
        </p>
      </div>
    )
  }

  if (!hasLoadedFromServer) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#181A1D] px-6 text-center text-white">
        <div className="h-[2px] w-10 bg-[#C48F56]" />
        <h1 className="mt-5 text-[22px] font-bold tracking-[-0.01em]">
          Không thể tải dữ liệu Portfolio
        </h1>
        <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed font-light text-white/70">
          {storageError ||
            'Máy chủ API hoặc cơ sở dữ liệu MySQL chưa sẵn sàng. Vui lòng kiểm tra kết nối và thử lại.'}
        </p>
        <button
          type="button"
          disabled={retrying}
          onClick={async () => {
            setRetrying(true)
            try {
              await reloadFromServer()
            } finally {
              setRetrying(false)
            }
          }}
          className="mt-6 bg-[#C48F56] px-6 py-2.5 text-[11.5px] font-semibold tracking-[0.16em] text-white uppercase transition-colors hover:bg-[#966D29] disabled:opacity-50 cursor-pointer"
        >
          {retrying ? 'Đang kết nối lại...' : 'Thử tải lại'}
        </button>
      </div>
    )
  }

  return <PublicPortfolio />
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PortfolioProvider>
        <AppRouter />
      </PortfolioProvider>
    </MotionConfig>
  )
}

export default App
