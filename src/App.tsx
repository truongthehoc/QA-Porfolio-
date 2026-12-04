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
  const { state, recordVisit, recordPhotoView } = usePortfolio()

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
    document.title = state.brand.pageTitle[lang] || state.brand.name
    window.localStorage.setItem(STORAGE_LANG_KEY, lang)
  }, [lang, state.brand.name, state.brand.pageTitle])

  const isMotionPlaying =
    state.settings.enableAutonomousMotion && !prefersReducedMotion

  const heroPhotos = useMemo(() => {
    const featured = state.photos.filter((p) => p.featuredInHero)
    return featured.length > 0 ? featured : state.photos.slice(0, 6)
  }, [state.photos])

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
        {/* 1. Banner — Full-bleed 100vh Autonomous Exhibition Slider */}
        <HeroExhibition
          photos={heroPhotos}
          lang={lang}
          isMotionPlaying={isMotionPlaying}
          onSelectPhoto={(photo) => openLightbox(photo, false)}
        />

        {/* 2. About — Circular Portrait, Bio & Stats */}
        <AboutSection lang={lang} isMotionPlaying={isMotionPlaying} />

        {/* 3. Works — Autonomous Kinetic Gallery & Filmstrip */}
        <AutonomousGallery
          photos={state.photos}
          lang={lang}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          isMotionPlaying={isMotionPlaying}
          onSelectPhoto={openLightbox}
        />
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
  const [adminView, setAdminView] = useState<boolean>(() => isAdminRoute())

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
