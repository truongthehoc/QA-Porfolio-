import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { AnimatePresence, motion, type TargetAndTransition, type Variants } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Images,
  Maximize2,
  Pause,
  Play,
  Shuffle,
} from 'lucide-react'
import {
  UI_COPY,
  type Language,
  type PhotoItem,
} from '../data/portfolio'
import { usePortfolio } from '../context/PortfolioContext'
import {
  buildRandomAlbumSpreads,
  type AlbumSpread,
  type AlbumSpreadLayout,
  type AlbumViewport,
} from '../utils/albumSpreads'
import {
  isImageLoaded,
  markImageLoaded,
  preloadImage,
  preloadImages,
  useResolvedMediaUrl,
} from './SmartImage'

interface HeroExhibitionProps {
  photos: PhotoItem[]
  lang: Language
  isMotionPlaying: boolean
  onSelectPhoto: (photo: PhotoItem, startAutoPlay?: boolean) => void
}

const ENTER_EASE = [0.22, 1, 0.36, 1] as const
const EXIT_EASE = [0.4, 0, 0.2, 1] as const

interface TransitionPreset {
  initial: (slotIndex: number) => TargetAndTransition
  animate: (slotIndex: number) => TargetAndTransition
  exit: (slotIndex: number) => TargetAndTransition
}

const SPREAD_TRANSITIONS: TransitionPreset[] = [
  // 0: Mirror Mist Bloom (Tan biến ánh gương mờ sương)
  {
    initial: () => ({
      opacity: 0,
      scale: 1.05,
      y: 16,
      filter: 'blur(18px) brightness(1.16)',
    }),
    animate: (i) => ({
      opacity: 1,
      scale: 1,
      y: 0,
      filter: 'blur(0px) brightness(1)',
      transition: {
        duration: 1.15,
        delay: i * 0.11,
        ease: ENTER_EASE,
      },
    }),
    exit: (i) => ({
      opacity: 0,
      scale: 0.96,
      y: -10,
      filter: 'blur(16px) brightness(1.1)',
      transition: {
        duration: 0.85,
        delay: i * 0.06,
        ease: EXIT_EASE,
      },
    }),
  },
  // 1: Silk Gallery Wipe (Màn lụa quét ngang êm ái)
  {
    initial: () => ({
      opacity: 0,
      x: -26,
      scale: 1.02,
      clipPath: 'inset(0% 100% 0% 0% round 12px)',
      filter: 'blur(6px)',
    }),
    animate: (i) => ({
      opacity: 1,
      x: 0,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0% round 12px)',
      filter: 'blur(0px)',
      transition: {
        duration: 1.2,
        delay: i * 0.12,
        ease: ENTER_EASE,
      },
    }),
    exit: (i) => ({
      opacity: 0,
      x: 24,
      clipPath: 'inset(0% 0% 0% 100% round 12px)',
      filter: 'blur(8px)',
      transition: {
        duration: 0.85,
        delay: i * 0.06,
        ease: EXIT_EASE,
      },
    }),
  },
  // 2: Album Page Drift (Trang album trôi nhẹ lệch tầng)
  {
    initial: (i) => ({
      opacity: 0,
      x: 34 + i * 10,
      y: 20,
      rotate: i % 2 === 0 ? 1.4 : -1.2,
      scale: 0.94,
      filter: 'blur(12px)',
    }),
    animate: (i) => ({
      opacity: 1,
      x: 0,
      y: 0,
      rotate: 0,
      scale: 1,
      filter: 'blur(0px)',
      transition: {
        duration: 1.2,
        delay: i * 0.11,
        ease: ENTER_EASE,
      },
    }),
    exit: (i) => ({
      opacity: 0,
      x: -30 - i * 8,
      y: -14,
      rotate: i % 2 === 0 ? -1.1 : 1.1,
      scale: 0.95,
      filter: 'blur(12px)',
      transition: {
        duration: 0.85,
        delay: i * 0.05,
        ease: EXIT_EASE,
      },
    }),
  },
  // 3: Film Light Exposure (Phơi sáng phim dịu ấm)
  {
    initial: () => ({
      opacity: 0,
      scale: 1.03,
      filter: 'brightness(1.48) contrast(0.86) blur(12px)',
    }),
    animate: (i) => ({
      opacity: 1,
      scale: 1,
      filter: 'brightness(1) contrast(1) blur(0px)',
      transition: {
        duration: 1.25,
        delay: i * 0.12,
        ease: ENTER_EASE,
      },
    }),
    exit: (i) => ({
      opacity: 0,
      scale: 0.98,
      filter: 'brightness(1.36) blur(14px)',
      transition: {
        duration: 0.9,
        delay: i * 0.05,
        ease: EXIT_EASE,
      },
    }),
  },
  // 4: Vertical Glass Veil (Màn kính mở dọc từ tâm)
  {
    initial: () => ({
      opacity: 0,
      scale: 1.04,
      clipPath: 'inset(42% 0% 42% 0% round 12px)',
      filter: 'blur(8px)',
    }),
    animate: (i) => ({
      opacity: 1,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0% round 12px)',
      filter: 'blur(0px)',
      transition: {
        duration: 1.18,
        delay: i * 0.12,
        ease: ENTER_EASE,
      },
    }),
    exit: (i) => ({
      opacity: 0,
      clipPath: 'inset(36% 0% 36% 0% round 12px)',
      filter: 'blur(10px)',
      transition: {
        duration: 0.85,
        delay: i * 0.06,
        ease: EXIT_EASE,
      },
    }),
  },
  // 5: Crystal Depth Bloom (Thu phóng chiều sâu mặt gương)
  {
    initial: () => ({
      opacity: 0,
      scale: 0.89,
      y: 12,
      filter: 'blur(16px)',
    }),
    animate: (i) => ({
      opacity: 1,
      scale: 1,
      y: 0,
      filter: 'blur(0px)',
      transition: {
        duration: 1.22,
        delay: i * 0.11,
        ease: ENTER_EASE,
      },
    }),
    exit: (i) => ({
      opacity: 0,
      scale: 1.06,
      filter: 'blur(14px)',
      transition: {
        duration: 0.88,
        delay: i * 0.05,
        ease: EXIT_EASE,
      },
    }),
  },
  // 6: Aperture Iris Reveal (Vòng sáng ống kính mở dần)
  {
    initial: () => ({
      opacity: 0,
      scale: 1.04,
      clipPath: 'circle(10% at 50% 50%)',
      filter: 'blur(10px)',
    }),
    animate: (i) => ({
      opacity: 1,
      scale: 1,
      clipPath: 'circle(85% at 50% 50%)',
      filter: 'blur(0px)',
      transition: {
        duration: 1.25,
        delay: i * 0.12,
        ease: ENTER_EASE,
      },
    }),
    exit: (i) => ({
      opacity: 0,
      scale: 0.97,
      clipPath: 'circle(18% at 50% 50%)',
      filter: 'blur(12px)',
      transition: {
        duration: 0.88,
        delay: i * 0.06,
        ease: EXIT_EASE,
      },
    }),
  },
]

function detectViewport(): AlbumViewport {
  if (typeof window === 'undefined') return 'desktop'
  if (window.matchMedia('(min-width: 1024px)').matches) return 'desktop'
  if (window.matchMedia('(min-width: 640px)').matches) return 'tablet'
  return 'mobile'
}

function useAlbumViewport(): AlbumViewport {
  const [viewport, setViewport] = useState<AlbumViewport>(() => detectViewport())

  useEffect(() => {
    const mqDesktop = window.matchMedia('(min-width: 1024px)')
    const mqTablet = window.matchMedia('(min-width: 640px)')

    const update = () => {
      if (mqDesktop.matches) setViewport('desktop')
      else if (mqTablet.matches) setViewport('tablet')
      else setViewport('mobile')
    }

    update()
    mqDesktop.addEventListener('change', update)
    mqTablet.addEventListener('change', update)
    return () => {
      mqDesktop.removeEventListener('change', update)
      mqTablet.removeEventListener('change', update)
    }
  }, [])

  return viewport
}

function getFrameSizingClasses(
  layout: AlbumSpreadLayout,
  slotIndex: number
): {
  slotWrapper: string
  image: string
  staggerOffset: string
} {
  switch (layout) {
    case 'portrait-trio': {
      const isCenter = slotIndex === 1
      return {
        slotWrapper: 'flex min-w-0 flex-1 max-w-[33%] justify-center',
        image: isCenter
          ? 'max-h-[min(calc(100vh-320px),490px)]'
          : 'max-h-[min(calc(100vh-360px),445px)]',
        staggerOffset: isCenter ? '-translate-y-1.5' : '',
      }
    }
    case 'portrait-duo':
      return {
        slotWrapper: 'flex min-w-0 flex-1 max-w-[46%] justify-center',
        image:
          'max-h-[min(calc(100dvh-290px),480px)] lg:max-h-[min(calc(100vh-305px),510px)]',
        staggerOffset: '',
      }
    case 'landscape-duo':
      return {
        slotWrapper: 'flex min-w-0 flex-1 max-w-[49%] justify-center',
        image: 'max-h-[min(calc(100vh-325px),430px)]',
        staggerOffset: '',
      }
    case 'landscape-solo':
      return {
        slotWrapper: 'flex min-w-0 w-full max-w-[1040px] justify-center',
        image:
          'max-h-[min(calc(100dvh-285px),520px)] lg:max-h-[min(calc(100vh-295px),535px)]',
        staggerOffset: '',
      }
    case 'portrait-solo':
    default:
      return {
        slotWrapper: 'flex min-w-0 w-full max-w-[680px] justify-center',
        image:
          'max-h-[min(calc(100dvh-275px),540px)] sm:max-h-[min(calc(100dvh-285px),560px)] lg:max-h-[min(calc(100vh-295px),535px)]',
        staggerOffset: '',
      }
  }
}

function MirrorAlbumFrame({
  photo,
  categoryLabel,
  lang,
  layout,
  slotIndex,
  isFirstSpread,
  isMotionPlaying,
  isPaused,
  transitionPreset,
  onHoverPhoto,
  onSelectPhoto,
}: {
  photo: PhotoItem
  categoryLabel: string
  lang: Language
  layout: AlbumSpreadLayout
  slotIndex: number
  isFirstSpread: boolean
  isMotionPlaying: boolean
  isPaused: boolean
  transitionPreset: TransitionPreset
  onHoverPhoto: (photo: PhotoItem | null) => void
  onSelectPhoto: (photo: PhotoItem) => void
}) {
  const resolvedSrc = useResolvedMediaUrl(photo.src)
  const sizing = getFrameSizingClasses(layout, slotIndex)
  const floatVariant = slotIndex % 3
  const sheenDelaySec = 0.85 + slotIndex * 0.28

  const frameVariants = useMemo<Variants>(
    () => ({
      initial: transitionPreset.initial(slotIndex),
      animate: transitionPreset.animate(slotIndex),
      exit: transitionPreset.exit(slotIndex),
    }),
    [transitionPreset, slotIndex]
  )

  return (
    <motion.div
      variants={frameVariants}
      className={`${sizing.slotWrapper} ${sizing.staggerOffset} will-change-transform`}
    >
      <div
        className={`group relative inline-flex max-w-full flex-col items-center ${
          isMotionPlaying
            ? `hero-photo-float hero-photo-float-${floatVariant}`
            : ''
        }`}
        style={
          isMotionPlaying
            ? {
                animationPlayState: isPaused ? 'paused' : 'running',
                animationDelay: `${1.15 + slotIndex * 0.45}s`,
              }
            : undefined
        }
        onMouseEnter={() => onHoverPhoto(photo)}
        onMouseLeave={() => onHoverPhoto(null)}
      >
        {/* Main Uncropped Framed Photograph */}
        <button
          type="button"
          onClick={() => onSelectPhoto(photo)}
          aria-label={`${UI_COPY.hero.viewWork[lang]}: ${photo.title[lang]}`}
          className="relative inline-flex max-w-full items-center justify-center overflow-hidden rounded-xl bg-[#EAE6DF] shadow-[0_24px_56px_-14px_rgba(17,17,17,0.34),0_6px_18px_rgba(17,17,17,0.12)] ring-1 ring-white/75 transition-all duration-500 ease-out group-hover:-translate-y-1.5 group-hover:shadow-[0_32px_68px_-14px_rgba(17,17,17,0.42),0_8px_24px_rgba(196,143,86,0.18)] cursor-pointer"
        >
          <img
            src={resolvedSrc || photo.blurDataUrl || ''}
            alt={photo.title[lang]}
            loading="eager"
            decoding="async"
            fetchPriority={isFirstSpread && slotIndex === 0 ? 'high' : 'auto'}
            onLoad={() => markImageLoaded(resolvedSrc)}
            className={`block h-auto w-auto max-w-full object-contain select-none ${sizing.image}`}
          />

          {/* Automated Entrance Specular Mirror Light Sweep */}
          {isMotionPlaying && (
            <span
              aria-hidden="true"
              className="album-mirror-gleam pointer-events-none absolute inset-y-0 left-0 w-[48%]"
              style={{
                animationDelay: `${sheenDelaySec}s`,
                animationPlayState: isPaused ? 'paused' : 'running',
              }}
            />
          )}

          {/* Interactive Hover Mirror Glint */}
          <span
            aria-hidden="true"
            className="album-hover-glint pointer-events-none absolute inset-y-0 left-0 w-[52%]"
          />

          {/* Crystalline Bevel Edge & Corner Glare */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.68),inset_0_-1px_1px_rgba(17,17,17,0.14)]"
          />

          {/* Hover-Only Glass Caption Overlay */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/68 via-black/26 to-transparent px-3.5 pt-10 pb-3 text-left opacity-0 transition-opacity duration-350 group-hover:opacity-100 sm:px-4 sm:pb-3.5">
            <div className="min-w-0 translate-y-1.5 transition-transform duration-350 group-hover:translate-y-0">
              {categoryLabel && (
                <p className="truncate text-[9.5px] font-semibold tracking-[0.16em] text-[#E6BC82] uppercase">
                  {categoryLabel}
                </p>
              )}
              <p className="mt-0.5 truncate text-[13px] font-semibold text-white sm:text-[14px]">
                {photo.title[lang]}
              </p>
            </div>
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/88 text-[#111111] shadow-sm backdrop-blur-md">
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
          </div>
        </button>

        {/* Soft Contact Shadow Between Print & Mirror Plane */}
        <span
          aria-hidden="true"
          className="pointer-events-none -mt-0.5 h-2 w-[84%] rounded-full bg-black/20 blur-[6px] transition-all duration-500 group-hover:w-[76%] group-hover:opacity-65"
        />

        {/* Real Inverted Mirror Reflection ("Ánh Gương") Underneath Frame */}
        <div
          aria-hidden="true"
          className="album-mirror-reflection-mask pointer-events-none relative mt-[1px] h-[44px] w-full shrink-0 overflow-hidden rounded-t-lg transition-all duration-500 group-hover:translate-y-1 group-hover:opacity-75 sm:h-[58px] lg:h-[72px]"
        >
          {resolvedSrc && (
            <img
              src={resolvedSrc}
              alt=""
              loading="eager"
              decoding="async"
              className="absolute inset-0 h-full w-full -scale-y-100 object-cover object-bottom opacity-68 blur-[1.1px] saturate-95 select-none"
            />
          )}
          {/* Subtle Specular Glass Tint Across Reflection */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/18 via-white/8 to-transparent" />
        </div>
      </div>
    </motion.div>
  )
}

export function HeroExhibition({
  photos,
  lang,
  isMotionPlaying,
  onSelectPhoto,
}: HeroExhibitionProps) {
  const { state } = usePortfolio()
  const brand = state.brand
  const categories = state.categories
  const slideDurationMs = Math.max(3000, state.settings.bannerIntervalMs || 5600)
  const viewport = useAlbumViewport()

  const photoSignature = useMemo(
    () =>
      photos
        .map(
          (p) =>
            `${p.id}:${p.aspect}:${p.imageMeta?.width ?? 0}x${p.imageMeta?.height ?? 0}`
        )
        .join('|'),
    [photos]
  )

  const cycleSeedRef = useRef(1)
  const [spreads, setSpreads] = useState<AlbumSpread[]>(() =>
    buildRandomAlbumSpreads(photos, viewport, undefined, 0)
  )
  const [activeIndex, setActiveIndex] = useState(0)
  const [cycleKey, setCycleKey] = useState(0)
  const [isPausedByHover, setIsPausedByHover] = useState(false)
  const [isPausedByUser, setIsPausedByUser] = useState(false)
  const [hoveredPhoto, setHoveredPhoto] = useState<PhotoItem | null>(null)

  const transitionTokenRef = useRef(0)
  const timerStateRef = useRef<{
    cycleKey: number
    durationMs: number
    remainingMs: number
  }>({
    cycleKey: 0,
    durationMs: slideDurationMs,
    remainingMs: slideDurationMs,
  })

  // Rebuild randomized orientation-aware album spreads whenever viewport tier or works list changes
  useEffect(() => {
    const nextSeed = cycleSeedRef.current++
    setSpreads(buildRandomAlbumSpreads(photos, viewport, undefined, nextSeed))
    setActiveIndex(0)
    setHoveredPhoto(null)
    setCycleKey((k) => k + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoSignature, viewport])

  const totalSpreads = spreads.length
  const safeIndex = totalSpreads > 0 ? activeIndex % totalSpreads : 0
  const currentSpread = spreads[safeIndex] ?? spreads[0]
  const nextSpread =
    totalSpreads > 1 ? spreads[(safeIndex + 1) % totalSpreads] : undefined

  const leadPhoto = currentSpread?.photos[0]
  const focusedPhoto =
    hoveredPhoto && currentSpread?.photos.some((p) => p.id === hoveredPhoto.id)
      ? hoveredPhoto
      : leadPhoto

  const resolvedBackdropSrc = useResolvedMediaUrl(focusedPhoto?.src)

  // Warm browser cache & decode upcoming spread photos immediately
  useEffect(() => {
    if (!nextSpread) return
    preloadImages(nextSpread.photos.map((p) => p.src))
  }, [nextSpread])

  // Background preload all works for zero-stutter dynamic album transitions
  useEffect(() => {
    if (photos.length <= 1) return
    const timer = window.setTimeout(() => {
      preloadImages(photos.map((p) => p.src))
    }, 140)
    return () => window.clearTimeout(timer)
  }, [photos])

  useEffect(() => {
    return () => {
      transitionTokenRef.current += 1
    }
  }, [])

  const preloadSpreadPhotos = useCallback(async (target: AlbumSpread) => {
    const uncached = target.photos
      .map((p) => p.src)
      .filter((src) => src && !isImageLoaded(src))
    if (uncached.length === 0) return
    await Promise.race([
      Promise.all(uncached.map((src) => preloadImage(src))),
      new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
    ])
  }, [])

  const transitionToIndex = useCallback(
    async (targetIdx: number) => {
      if (totalSpreads === 0) return

      // When finishing the last spread of a cycle, automatically deal a fresh random album cycle!
      if (targetIdx >= totalSpreads && photos.length > 1) {
        const token = ++transitionTokenRef.current
        const nextSeed = cycleSeedRef.current++
        const freshSpreads = buildRandomAlbumSpreads(
          photos,
          viewport,
          leadPhoto?.id,
          nextSeed
        )
        if (freshSpreads[0]) {
          await preloadSpreadPhotos(freshSpreads[0])
        }
        if (token !== transitionTokenRef.current) return
        setSpreads(freshSpreads)
        setActiveIndex(0)
        setHoveredPhoto(null)
        setCycleKey((k) => k + 1)
        return
      }

      if (totalSpreads <= 1) return
      const normalizedIdx = ((targetIdx % totalSpreads) + totalSpreads) % totalSpreads
      if (normalizedIdx === safeIndex) return

      const token = ++transitionTokenRef.current
      const targetSpread = spreads[normalizedIdx]
      if (targetSpread) {
        await preloadSpreadPhotos(targetSpread)
      }
      if (token !== transitionTokenRef.current) return

      setActiveIndex(normalizedIdx)
      setHoveredPhoto(null)
      setCycleKey((k) => k + 1)
    },
    [
      leadPhoto?.id,
      photos,
      preloadSpreadPhotos,
      safeIndex,
      spreads,
      totalSpreads,
      viewport,
    ]
  )

  const handleShuffleNow = useCallback(async () => {
    if (photos.length <= 1) return
    const token = ++transitionTokenRef.current
    const nextSeed = cycleSeedRef.current++
    const freshSpreads = buildRandomAlbumSpreads(
      photos,
      viewport,
      leadPhoto?.id,
      nextSeed
    )
    if (freshSpreads[0]) {
      await preloadSpreadPhotos(freshSpreads[0])
    }
    if (token !== transitionTokenRef.current) return
    setSpreads(freshSpreads)
    setActiveIndex(0)
    setHoveredPhoto(null)
    setCycleKey((k) => k + 1)
  }, [leadPhoto?.id, photos, preloadSpreadPhotos, viewport])

  const isPaused = isPausedByHover || isPausedByUser
  const isAnimating = isMotionPlaying && !isPaused && totalSpreads > 1

  // Pause/resume auto-advance timer cleanly without resetting remaining duration on hover
  useEffect(() => {
    if (!isAnimating) return

    const timerState = timerStateRef.current
    if (
      timerState.cycleKey !== cycleKey ||
      timerState.durationMs !== slideDurationMs
    ) {
      timerState.cycleKey = cycleKey
      timerState.durationMs = slideDurationMs
      timerState.remainingMs = slideDurationMs
    }

    const waitMs = Math.max(100, timerState.remainingMs)
    const startedAt = performance.now()
    let fired = false

    const timer = window.setTimeout(() => {
      fired = true
      timerState.remainingMs = slideDurationMs
      void transitionToIndex(safeIndex + 1)
    }, waitMs)

    return () => {
      window.clearTimeout(timer)
      if (
        !fired &&
        timerState.cycleKey === cycleKey &&
        timerState.durationMs === slideDurationMs
      ) {
        const elapsed = performance.now() - startedAt
        timerState.remainingMs = Math.max(0, waitMs - elapsed)
      }
    }
  }, [isAnimating, safeIndex, cycleKey, slideDurationMs, transitionToIndex])

  if (!currentSpread || !leadPhoto) {
    return (
      <section
        id="trang-chu"
        className="relative flex min-h-[540px] w-full items-center justify-center border-b border-[#EAE7E1] bg-[#FAF9F6] px-6 pt-24 text-center text-[#111111]"
      >
        <div className="max-w-xl">
          <div className="mx-auto h-[2px] w-12 bg-[#C48F56]" />
          <h1 className="mt-5 text-[34px] font-bold tracking-[0.1em] text-[#B56B27] uppercase sm:text-[46px]">
            {brand.name}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed font-normal text-[#555555]">
            {brand.tagline[lang]}
          </p>
        </div>
      </section>
    )
  }

  const transitionPreset =
    SPREAD_TRANSITIONS[cycleKey % SPREAD_TRANSITIONS.length]
  const ambientBackdropUrl =
    resolvedBackdropSrc || focusedPhoto?.blurDataUrl || ''
  const activeFocus = focusedPhoto ?? leadPhoto
  const focusCategoryLabel =
    categories.find((c) => c.id === activeFocus.category)?.shortLabel[lang] ?? ''
  const spreadCount = currentSpread.photos.length
  const layoutPillText = `${spreadCount} ${
    currentSpread.orientation === 'landscape'
      ? UI_COPY.hero.landscapeFrame[lang]
      : UI_COPY.hero.portraitFrame[lang]
  }`
  const currentCounter = String(safeIndex + 1).padStart(2, '0')
  const totalCounter = String(totalSpreads).padStart(2, '0')

  const spreadContainerClass =
    currentSpread.layout === 'portrait-trio'
      ? 'flex w-full max-w-[1320px] items-end justify-center gap-4 lg:gap-6 xl:gap-8'
      : currentSpread.layout === 'portrait-duo'
        ? 'flex w-full max-w-[1120px] items-end justify-center gap-5 sm:gap-8 lg:gap-12'
        : currentSpread.layout === 'landscape-duo'
          ? 'flex w-full max-w-[1360px] items-end justify-center gap-5 lg:gap-7 xl:gap-9'
          : 'flex w-full max-w-[1080px] items-end justify-center'

  return (
    <section
      id="trang-chu"
      className="relative flex w-full flex-col overflow-hidden border-b border-[#EAE7E1] bg-[#FAF9F6] pt-[84px] pb-3 sm:pb-5 lg:h-screen lg:min-h-[650px] lg:max-h-[960px] lg:pb-6"
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => {
        setIsPausedByHover(false)
        setHoveredPhoto(null)
      }}
    >
      {/* Left-Edge Vertical Social Strip (Ultra-Wide Desktop Only) */}
      <div className="absolute left-3.5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center 2xl:flex">
        <div className="writing-vertical-rl flex items-center gap-4 text-[10.5px] font-medium tracking-[0.2em] text-[#7D7A72]">
          <a
            href={brand.instagram}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#B56B27]"
          >
            instagram
          </a>
          <span className="h-1 w-1 rounded-full bg-[#C48F56]" />
          <a
            href={brand.facebook}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#B56B27]"
          >
            facebook
          </a>
          <span className="h-1 w-1 rounded-full bg-[#C48F56]" />
          <a
            href={`mailto:${brand.email}`}
            className="transition-colors hover:text-[#B56B27]"
          >
            email
          </a>
        </div>
      </div>

      {/* Full-Width Crystalline Mirror Album Stage */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-3.5 sm:px-7 lg:px-12">
        <div className="relative flex h-[calc(100dvh-146px)] min-h-[490px] max-h-[820px] w-full flex-1 flex-col overflow-hidden rounded-2xl border border-white/80 bg-[#ECEAE4] shadow-[0_26px_70px_-26px_rgba(17,17,17,0.20),inset_0_1px_1px_rgba(255,255,255,0.92)] ring-1 ring-black/[0.06] sm:h-[calc(100dvh-154px)] lg:h-full lg:max-h-none">
          {/* Dynamic Frosted-Glass Atmospheric Backdrop */}
          {ambientBackdropUrl && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.img
                  key={activeFocus.id}
                  src={ambientBackdropUrl}
                  alt=""
                  initial={{ opacity: 0, scale: 1.09 }}
                  animate={{ opacity: 0.88, scale: 1.04 }}
                  exit={{ opacity: 0, scale: 1.01 }}
                  transition={{ duration: 1.35, ease: ENTER_EASE }}
                  className={`absolute inset-0 h-full w-full object-cover blur-[6px] saturate-125 brightness-104 ${
                    isMotionPlaying ? 'hero-glass-drift' : ''
                  }`}
                  style={
                    isMotionPlaying
                      ? { animationPlayState: isPaused ? 'paused' : 'running' }
                      : undefined
                  }
                />
              </AnimatePresence>

              {/* Soft Optical Pearl-Glass Veil */}
              <div className="absolute inset-0 bg-white/30 backdrop-blur-[14px] backdrop-saturate-125" />
              <div className="absolute inset-0 bg-gradient-to-b from-white/42 via-white/14 to-white/38" />

              {/* Subtle Top Gallery Light Shaft */}
              <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-white/45 to-transparent" />

              {/* Polished Mirror Floor Horizon Plane */}
              <div className="album-mirror-floor absolute inset-x-0 bottom-0 h-[30%] border-t border-white/70 sm:h-[29%] lg:h-[28%]">
                <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-white/95 to-transparent" />
              </div>

              {/* Crisp Inner Glass Rim */}
              <div className="absolute inset-0 rounded-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.82),inset_0_-1px_1px_rgba(17,17,17,0.06)]" />
            </div>
          )}

          {/* Top Editorial Album Header Strip */}
          <div className="relative z-20 flex shrink-0 items-center justify-between gap-4 px-4 pt-3.5 pb-1 sm:px-6 sm:pt-4 lg:px-8 lg:pt-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="hidden h-[1.5px] w-6 shrink-0 bg-[#C48F56] sm:inline-block" />
              <div className="min-w-0">
                <p className="text-[9.5px] font-semibold tracking-[0.22em] text-[#8F602B] uppercase sm:text-[10px]">
                  {UI_COPY.hero.dynamicAlbumBadge[lang]}
                  {focusCategoryLabel ? ` · ${focusCategoryLabel}` : ''}
                </p>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h1
                    key={`${activeFocus.id}-${lang}`}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.28, ease: ENTER_EASE }}
                    className="truncate text-[16px] leading-snug font-bold tracking-[-0.015em] text-[#111111] sm:text-[19px] lg:text-[22px]"
                  >
                    {activeFocus.title[lang]}
                  </motion.h1>
                </AnimatePresence>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden rounded-full border border-white/80 bg-white/62 px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#3A3732] uppercase shadow-[0_2px_10px_rgba(17,17,17,0.06)] backdrop-blur-md sm:inline-flex">
                {layoutPillText}
              </span>
              <button
                type="button"
                onClick={() => onSelectPhoto(activeFocus, true)}
                className="hidden items-center gap-1.5 rounded-full border border-white/80 bg-[#111111]/88 px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.15em] text-white uppercase shadow-xs backdrop-blur-md transition-colors hover:bg-[#C48F56] lg:inline-flex cursor-pointer"
              >
                <Maximize2 className="h-3 w-3" strokeWidth={2} />
                <span>{UI_COPY.hero.fullscreen[lang]}</span>
              </button>
            </div>
          </div>

          {/* Multi-Photo Orientation-Aware Mirror Stage */}
          <div className="relative z-10 min-h-0 w-full flex-1">
            <AnimatePresence initial={false}>
              <motion.div
                key={currentSpread.id}
                variants={{
                  initial: { opacity: 1 },
                  animate: { opacity: 1 },
                  exit: {
                    opacity: 1,
                    transition: { when: 'afterChildren' },
                  },
                }}
                initial="initial"
                animate="animate"
                exit="exit"
                className="absolute inset-0 flex items-center justify-center px-4 pt-2 pb-1 sm:px-7 lg:px-10"
              >
                <div className={spreadContainerClass}>
                  {currentSpread.photos.map((photo, slotIdx) => {
                    const catLabel =
                      categories.find((c) => c.id === photo.category)
                        ?.shortLabel[lang] ?? ''
                    return (
                      <MirrorAlbumFrame
                        key={`${currentSpread.id}-${photo.id}`}
                        photo={photo}
                        categoryLabel={catLabel}
                        lang={lang}
                        layout={currentSpread.layout}
                        slotIndex={slotIdx}
                        isFirstSpread={cycleKey === 0}
                        isMotionPlaying={isMotionPlaying}
                        isPaused={isPaused}
                        transitionPreset={transitionPreset}
                        onHoverPhoto={setHoveredPhoto}
                        onSelectPhoto={(p) => onSelectPhoto(p, false)}
                      />
                    )
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Dedicated Bottom Frosted-Glass Album Control Bar */}
          <div className="relative z-20 flex shrink-0 items-center justify-between gap-2 px-4 pb-3.5 pt-1 sm:gap-3 sm:px-6 sm:pb-4 lg:px-8 lg:pb-5">
            {/* Left: Spread Counter & Story Excerpt */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <span className="shrink-0 whitespace-nowrap rounded-full border border-white/85 bg-white/76 px-3 py-1 text-[10.5px] font-semibold tracking-[0.14em] text-[#111111] shadow-[0_4px_14px_rgba(17,17,17,0.07)] backdrop-blur-md tabular-nums">
                {currentCounter} / {totalCounter}
              </span>

              <span className="shrink-0 whitespace-nowrap rounded-full border border-white/75 bg-white/68 px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.12em] text-[#5B564D] uppercase backdrop-blur-md sm:hidden">
                {layoutPillText}
              </span>

              <p className="hidden max-w-[340px] truncate text-[12px] font-normal text-[#4C4842] xl:block">
                {[activeFocus.location[lang], activeFocus.camera, activeFocus.lens]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            {/* Center: Animated Album Timeline & Spread Selectors (Desktop) */}
            {totalSpreads > 1 && (
              <div
                role="tablist"
                aria-label={UI_COPY.hero.slideTablist[lang]}
                className="hidden items-center gap-1.5 md:flex"
              >
                {spreads.slice(0, 10).map((spread, idx) => {
                  const isActive = idx === safeIndex
                  return (
                    <button
                      key={spread.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`${UI_COPY.hero.spreadLabel[lang]} ${idx + 1}`}
                      onClick={() => void transitionToIndex(idx)}
                      className={`relative h-[5px] overflow-hidden rounded-full transition-all duration-300 cursor-pointer ${
                        isActive
                          ? 'w-12 bg-black/15'
                          : 'w-2.5 bg-black/18 hover:bg-[#C48F56]/70'
                      }`}
                    >
                      {isActive && (
                        <span
                          key={`timeline-${cycleKey}-${slideDurationMs}`}
                          className="album-timeline-fill absolute inset-0 rounded-full bg-[#C48F56]"
                          style={{
                            animationDuration: `${slideDurationMs}ms`,
                            animationPlayState: isAnimating
                              ? 'running'
                              : 'paused',
                          }}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Right: Shuffle, Play/Pause, Prev/Next */}
            {totalSpreads > 1 && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleShuffleNow()}
                  title={UI_COPY.hero.shuffle[lang]}
                  aria-label={UI_COPY.hero.shuffle[lang]}
                  className="hidden h-8 items-center gap-1.5 rounded-full border border-white/85 bg-white/76 px-3 text-[10px] font-semibold tracking-[0.12em] text-[#111111] uppercase shadow-[0_4px_14px_rgba(17,17,17,0.08)] backdrop-blur-md transition-all hover:border-[#C48F56] hover:bg-[#C48F56] hover:text-white sm:inline-flex cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>{UI_COPY.hero.shuffle[lang]}</span>
                </button>

                {isMotionPlaying && (
                  <button
                    type="button"
                    onClick={() => setIsPausedByUser((v) => !v)}
                    title={
                      isPausedByUser
                        ? UI_COPY.hero.play[lang]
                        : UI_COPY.hero.pause[lang]
                    }
                    aria-label={
                      isPausedByUser
                        ? UI_COPY.hero.play[lang]
                        : UI_COPY.hero.pause[lang]
                    }
                    className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/85 bg-white/76 text-[#111111] shadow-[0_4px_14px_rgba(17,17,17,0.08)] backdrop-blur-md transition-all hover:border-[#111111] hover:bg-[#111111] hover:text-white sm:inline-flex cursor-pointer"
                  >
                    {isPausedByUser ? (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Pause className="h-3.5 w-3.5" strokeWidth={2} />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void transitionToIndex(safeIndex - 1)}
                  aria-label={UI_COPY.lightbox.prev[lang]}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/85 bg-white/76 text-[#111111] shadow-[0_4px_14px_rgba(17,17,17,0.08)] backdrop-blur-md transition-all hover:border-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  onClick={() => void transitionToIndex(safeIndex + 1)}
                  aria-label={UI_COPY.lightbox.next[lang]}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/85 bg-white/76 text-[#111111] shadow-[0_4px_14px_rgba(17,17,17,0.08)] backdrop-blur-md transition-all hover:border-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Floating Bottom Album Bar */}
      <div
        role="navigation"
        aria-label={UI_COPY.hero.slideTablist[lang]}
        className="fixed bottom-2 left-1/2 z-30 w-[calc(100%-2rem)] max-w-[330px] -translate-x-1/2 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-3 items-center gap-1 rounded-full border border-white/80 bg-white/88 p-1 shadow-[0_10px_30px_-8px_rgba(17,17,17,0.20),0_2px_8px_rgba(17,17,17,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-black/[0.06] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => onSelectPhoto(activeFocus, false)}
            className="flex flex-col items-center justify-center gap-[2px] rounded-full bg-[#C48F56] px-2.5 py-1.5 text-white shadow-[0_4px_12px_rgba(196,143,86,0.35)] transition-all duration-200 hover:bg-[#B56B27] active:scale-[0.96] cursor-pointer"
          >
            <Eye className="h-[14px] w-[14px]" strokeWidth={2} />
            <span className="text-[9px] leading-tight font-semibold tracking-[0.04em] uppercase">
              {UI_COPY.hero.viewWork[lang]}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleShuffleNow()}
            className="flex flex-col items-center justify-center gap-[2px] rounded-full px-2.5 py-1.5 text-[#2A2825] transition-all duration-200 hover:bg-[#C48F56]/10 active:scale-[0.96] cursor-pointer"
          >
            <Shuffle className="h-[14px] w-[14px] text-[#B56B27]" strokeWidth={2} />
            <span className="text-[9px] leading-tight font-semibold tracking-[0.04em] uppercase">
              {lang === 'vi' ? 'Ngẫu nhiên' : 'Shuffle'}
            </span>
          </button>

          <a
            href="#tac-pham"
            className="flex flex-col items-center justify-center gap-[2px] rounded-full px-2.5 py-1.5 text-[#2A2825] transition-all duration-200 hover:bg-[#C48F56]/10 active:scale-[0.96]"
          >
            <Images className="h-[14px] w-[14px] text-[#B56B27]" strokeWidth={2} />
            <span className="text-[9px] leading-tight font-semibold tracking-[0.04em] uppercase">
              {UI_COPY.hero.collection[lang]}
            </span>
          </a>
        </div>
      </div>
    </section>
  )
}
