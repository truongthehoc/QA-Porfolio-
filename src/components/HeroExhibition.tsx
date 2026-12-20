import { useState, useEffect, useCallback, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Eye, Images, Maximize2 } from 'lucide-react'
import {
  UI_COPY,
  type Language,
  type PhotoItem,
} from '../data/portfolio'
import { usePortfolio } from '../context/PortfolioContext'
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
  onSelectPhoto: (photo: PhotoItem) => void
}

const RING_RADIUS = 17
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const ENTER_EASE = [0.42, 0, 0.2, 1] as const
const EXIT_EASE = [0.4, 0, 0.2, 1] as const

const PHOTO_TRANSITIONS = [
  // 0: Tan biến mờ sương chậm rãi (Dreamy Mist Dissolve)
  {
    initial: {
      opacity: 0,
      scale: 1.07,
      filter: 'blur(24px) brightness(1.16) saturate(0.72)',
    },
    animate: {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px) brightness(1) saturate(1)',
      transition: { duration: 1.4, ease: ENTER_EASE },
    },
    exit: {
      opacity: 0,
      scale: 0.96,
      filter: 'blur(22px) brightness(1.12) saturate(0.75)',
      transition: { duration: 1.15, ease: EXIT_EASE },
    },
  },
  // 1: Vòng sáng ống kính mở dần (Slow Iris Aperture Reveal)
  {
    initial: {
      opacity: 0,
      scale: 1.05,
      clipPath: 'circle(8% at 50% 50%)',
      filter: 'blur(10px)',
    },
    animate: {
      opacity: 1,
      scale: 1,
      clipPath: 'circle(85% at 50% 50%)',
      filter: 'blur(0px)',
      transition: { duration: 1.45, ease: ENTER_EASE },
    },
    exit: {
      opacity: 0,
      scale: 0.97,
      clipPath: 'circle(18% at 50% 50%)',
      filter: 'blur(14px)',
      transition: { duration: 1.15, ease: EXIT_EASE },
    },
  },
  // 2: Màn lụa quét ngang êm ái (Slow Horizontal Silk Wipe)
  {
    initial: {
      opacity: 0,
      x: -24,
      scale: 1.02,
      clipPath: 'inset(0% 100% 0% 0% round 12px)',
      filter: 'blur(6px)',
    },
    animate: {
      opacity: 1,
      x: 0,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0% round 12px)',
      filter: 'blur(0px)',
      transition: { duration: 1.4, ease: ENTER_EASE },
    },
    exit: {
      opacity: 0,
      x: 24,
      clipPath: 'inset(0% 0% 0% 100% round 12px)',
      filter: 'blur(8px)',
      transition: { duration: 1.15, ease: EXIT_EASE },
    },
  },
  // 3: Phơi sáng phim dịu (Cinematic Film Exposure Dissolve)
  {
    initial: {
      opacity: 0,
      scale: 1.03,
      filter: 'brightness(1.55) contrast(0.84) blur(14px)',
    },
    animate: {
      opacity: 1,
      scale: 1,
      filter: 'brightness(1) contrast(1) blur(0px)',
      transition: { duration: 1.45, ease: ENTER_EASE },
    },
    exit: {
      opacity: 0,
      scale: 0.985,
      filter: 'brightness(1.42) blur(16px)',
      transition: { duration: 1.2, ease: EXIT_EASE },
    },
  },
  // 4: Màn mở dọc từ tâm (Slow Vertical Curtain Reveal)
  {
    initial: {
      opacity: 0,
      scale: 1.04,
      clipPath: 'inset(46% 0% 46% 0% round 12px)',
      filter: 'blur(8px)',
    },
    animate: {
      opacity: 1,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0% round 12px)',
      filter: 'blur(0px)',
      transition: { duration: 1.4, ease: ENTER_EASE },
    },
    exit: {
      opacity: 0,
      clipPath: 'inset(38% 0% 38% 0% round 12px)',
      filter: 'blur(12px)',
      transition: { duration: 1.15, ease: EXIT_EASE },
    },
  },
  // 5: Tan biến trôi chéo nhẹ nhàng (Slow Floating Drift Dissolve)
  {
    initial: {
      opacity: 0,
      x: 42,
      y: 16,
      rotate: 1.4,
      scale: 0.93,
      filter: 'blur(14px)',
    },
    animate: {
      opacity: 1,
      x: 0,
      y: 0,
      rotate: 0,
      scale: 1,
      filter: 'blur(0px)',
      transition: { duration: 1.45, ease: ENTER_EASE },
    },
    exit: {
      opacity: 0,
      x: -38,
      y: -12,
      rotate: -1.2,
      scale: 0.95,
      filter: 'blur(14px)',
      transition: { duration: 1.15, ease: EXIT_EASE },
    },
  },
  // 6: Zoom chiều sâu tan biến (Slow Depth Bloom Dissolve)
  {
    initial: {
      opacity: 0,
      scale: 0.88,
      filter: 'blur(18px)',
    },
    animate: {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      transition: { duration: 1.45, ease: ENTER_EASE },
    },
    exit: {
      opacity: 0,
      scale: 1.08,
      filter: 'blur(18px)',
      transition: { duration: 1.2, ease: EXIT_EASE },
    },
  },
] as const

function HeroPhotoFrame({
  photo,
  lang,
  isFirst,
  slideIndex,
  isMotionPlaying,
  isPaused,
  onSelectPhoto,
}: {
  photo: PhotoItem
  lang: Language
  isFirst: boolean
  slideIndex: number
  isMotionPlaying: boolean
  isPaused: boolean
  onSelectPhoto: (photo: PhotoItem) => void
}) {
  const resolvedSrc = useResolvedMediaUrl(photo.src)
  const floatVariant = slideIndex % 3

  return (
    <button
      type="button"
      onClick={() => onSelectPhoto(photo)}
      aria-label={`${UI_COPY.hero.viewWork[lang]}: ${photo.title[lang]}`}
      className={`group relative inline-flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-xl shadow-[0_24px_60px_-14px_rgba(17,17,17,0.34),0_4px_16px_rgba(17,17,17,0.10)] ring-1 ring-white/55 transition-shadow duration-500 hover:shadow-[0_30px_72px_-14px_rgba(17,17,17,0.40),0_8px_24px_rgba(17,17,17,0.14)] cursor-pointer ${
        isMotionPlaying
          ? `hero-photo-float hero-photo-float-${floatVariant}`
          : ''
      }`}
      style={
        isMotionPlaying
          ? { animationPlayState: isPaused ? 'paused' : 'running' }
          : undefined
      }
    >
      <img
        src={resolvedSrc || photo.blurDataUrl || ''}
        alt={photo.title[lang]}
        loading="eager"
        decoding="async"
        fetchPriority={isFirst ? 'high' : 'auto'}
        onLoad={() => markImageLoaded(resolvedSrc)}
        className="block h-auto max-h-[min(calc(100dvh-244px),640px)] w-auto max-w-full object-contain select-none sm:max-h-[min(calc(100dvh-256px),660px)] lg:max-h-[min(calc(100vh-280px),620px)]"
      />

      {/* Subtle Passing Specular Light Sheen After Entrance */}
      {isMotionPlaying && (
        <span
          aria-hidden="true"
          className="hero-photo-sheen pointer-events-none absolute inset-y-0 left-0 w-[44%] bg-gradient-to-r from-transparent via-white/24 to-transparent"
          style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
        />
      )}

      {/* Hairline soft inner glass highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)]"
      />

      {/* Subtle hover-only expand cue on the corner */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-[#111111] opacity-0 shadow-md ring-1 ring-white/80 backdrop-blur-md transition-all duration-300 group-hover:opacity-100 sm:right-3.5 sm:bottom-3.5"
      >
        <Maximize2 className="h-3.5 w-3.5" strokeWidth={2} />
      </span>
    </button>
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
  const slideDurationMs = Math.max(2500, state.settings.bannerIntervalMs || 5600)

  const [activeIndex, setActiveIndex] = useState(0)
  const [isPausedByHover, setIsPausedByHover] = useState(false)
  const [cycleKey, setCycleKey] = useState(0)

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

  const total = photos.length
  const safeIndex = total > 0 ? activeIndex % total : 0
  const current = photos[safeIndex] ?? photos[0]
  const nextSlide = photos[(safeIndex + 1) % Math.max(total, 1)]
  const resolvedCurrentSrc = useResolvedMediaUrl(current?.src)
  const resolvedNextSrc = useResolvedMediaUrl(nextSlide?.src)

  // Warm browser image cache + decode for the upcoming slide immediately
  useEffect(() => {
    if (!resolvedNextSrc) return
    void preloadImage(resolvedNextSrc)
  }, [resolvedNextSrc])

  // Preload & decode all hero slides right away so every transition is zero-stutter
  useEffect(() => {
    if (photos.length <= 1) return
    const timer = window.setTimeout(() => {
      preloadImages(photos.map((p) => p.src))
    }, 100)
    return () => window.clearTimeout(timer)
  }, [photos])

  useEffect(() => {
    return () => {
      transitionTokenRef.current += 1
    }
  }, [])

  const transitionTo = useCallback(
    async (targetIdx: number) => {
      if (total <= 1) return
      const normalizedIdx = ((targetIdx % total) + total) % total
      if (normalizedIdx === safeIndex) return

      const token = ++transitionTokenRef.current
      const targetPhoto = photos[normalizedIdx]

      // Ensure target image is decoded before starting the transition
      if (targetPhoto?.src && !isImageLoaded(targetPhoto.src)) {
        await Promise.race([
          preloadImage(targetPhoto.src),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
        ])
      }

      if (token !== transitionTokenRef.current) return

      setActiveIndex(normalizedIdx)
      setCycleKey((k) => k + 1)
    },
    [photos, safeIndex, total]
  )

  const isAnimating = isMotionPlaying && !isPausedByHover && total > 1

  // Pause/resume auto-advance timer seamlessly without resetting progress on hover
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

    const waitMs = Math.max(80, timerState.remainingMs)
    const startedAt = performance.now()
    let fired = false

    const timer = window.setTimeout(() => {
      fired = true
      timerState.remainingMs = slideDurationMs
      void transitionTo(safeIndex + 1)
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
  }, [isAnimating, safeIndex, cycleKey, slideDurationMs, transitionTo])

  if (!current) {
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

  const categoryLabel =
    categories.find((c) => c.id === current.category)?.shortLabel[lang] ?? ''
  const metaLabel = [current.location[lang], current.camera, current.lens]
    .filter(Boolean)
    .join(' · ')
  const ambientBackdropUrl = resolvedCurrentSrc || current.blurDataUrl || ''
  const currentCounter = String(safeIndex + 1).padStart(2, '0')
  const totalCounter = String(total).padStart(2, '0')

  return (
    <section
      id="trang-chu"
      className="relative w-full overflow-hidden border-b border-[#EAE7E1] bg-[#FAF9F6] pt-[84px] pb-4 sm:pt-[90px] sm:pb-6 lg:flex lg:min-h-screen lg:max-h-[960px] lg:items-center lg:pt-[84px] lg:pb-8"
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
    >
      {/* Left-Edge Vertical Social Strip (Wide Desktop Only) */}
      <div className="absolute left-4 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center 2xl:flex">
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

      {/* Main Editorial Split Container */}
      <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-10 lg:px-14">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          {/* Adaptive Frosted-Glass Exhibition Stage (Full Focus on Mobile, Right on Desktop) */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <div className="relative flex h-[calc(100dvh-152px)] min-h-[480px] max-h-[760px] w-full flex-col overflow-hidden rounded-2xl border border-white/75 bg-[#ECEAE4] shadow-[0_24px_60px_-24px_rgba(17,17,17,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)] ring-1 ring-black/[0.06] sm:h-[calc(100dvh-160px)] sm:max-h-[780px] lg:h-[calc(100vh-148px)] lg:min-h-[520px] lg:max-h-[760px]">
              {/* Crystalline Frosted Glass Backdrop (Retains Subtle Recognizable Details) */}
              {ambientBackdropUrl && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.img
                      key={current.id}
                      src={ambientBackdropUrl}
                      alt=""
                      initial={{ opacity: 0, scale: 1.09 }}
                      animate={{ opacity: 0.94, scale: 1.04 }}
                      exit={{ opacity: 0, scale: 1.01 }}
                      transition={{ duration: 1.4, ease: ENTER_EASE }}
                      className={`absolute inset-0 h-full w-full object-cover blur-[2px] saturate-125 brightness-102 ${
                        isMotionPlaying ? 'hero-glass-drift' : ''
                      }`}
                      style={
                        isMotionPlaying
                          ? {
                              animationPlayState: isPausedByHover
                                ? 'paused'
                                : 'running',
                            }
                          : undefined
                      }
                    />
                  </AnimatePresence>

                  {/* Single Optical Frost Layer — Clear Enough to Glimpse Shapes & Light */}
                  <div className="absolute inset-0 bg-white/14 backdrop-blur-[10px] backdrop-saturate-125" />
                  <div className="absolute inset-0 bg-gradient-to-br from-white/24 via-transparent to-white/10" />
                  <div className="absolute inset-0 rounded-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),inset_0_-1px_1px_rgba(17,17,17,0.06)]" />
                </div>
              )}

              {/* Uncropped Natural-Aspect-Ratio Photograph with Direct AnimatePresence Motion Child */}
              <div className="relative z-10 min-h-0 flex-1 w-full">
                <AnimatePresence initial={false} custom={cycleKey}>
                  <motion.div
                    key={current.id}
                    custom={cycleKey}
                    variants={{
                      initial: (idx: number) =>
                        PHOTO_TRANSITIONS[idx % PHOTO_TRANSITIONS.length].initial,
                      animate: (idx: number) =>
                        PHOTO_TRANSITIONS[idx % PHOTO_TRANSITIONS.length].animate,
                      exit: (idx: number) =>
                        PHOTO_TRANSITIONS[idx % PHOTO_TRANSITIONS.length].exit,
                    }}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute inset-0 flex items-center justify-center p-4 sm:p-7 lg:p-9"
                  >
                    <HeroPhotoFrame
                      photo={current}
                      lang={lang}
                      isFirst={safeIndex === 0}
                      slideIndex={safeIndex}
                      isMotionPlaying={isMotionPlaying}
                      isPaused={isPausedByHover}
                      onSelectPhoto={onSelectPhoto}
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Frosted-Glass Stage Navigation Bar (Dedicated Footer Row — Never Overlaps Photo) */}
              {total > 1 && (
                <div className="relative z-20 flex shrink-0 items-center justify-between px-4 pb-3.5 sm:px-6 sm:pb-4">
                  <span className="rounded-full border border-white/80 bg-white/68 px-3 py-1 text-[10.5px] font-semibold tracking-[0.14em] text-[#222222] shadow-[0_4px_14px_rgba(17,17,17,0.08)] backdrop-blur-md">
                    {currentCounter} / {totalCounter}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void transitionTo(safeIndex - 1)}
                      aria-label={UI_COPY.lightbox.prev[lang]}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/80 bg-white/70 text-[#111111] shadow-[0_4px_14px_rgba(17,17,17,0.08)] backdrop-blur-md transition-all hover:border-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void transitionTo(safeIndex + 1)}
                      aria-label={UI_COPY.lightbox.next[lang]}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/80 bg-white/70 text-[#111111] shadow-[0_4px_14px_rgba(17,17,17,0.08)] backdrop-blur-md transition-all hover:border-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Editorial Narrative & Controls Column (Desktop Only — Mobile Shows Photo Stage Only) */}
          <div className="order-2 hidden flex-col justify-between lg:order-1 lg:col-span-5 lg:flex lg:py-4">
            <div className="min-h-[210px] sm:min-h-[240px] lg:min-h-[290px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${current.id}-${lang}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                >
                  {categoryLabel && (
                    <div className="inline-flex items-center gap-2.5 text-[11px] font-semibold tracking-[0.22em] text-[#A97741] uppercase">
                      <span className="h-[1.5px] w-6 bg-[#C48F56]" />
                      <span>{categoryLabel}</span>
                    </div>
                  )}

                  <h1 className="mt-3.5 text-[30px] leading-[1.14] font-bold tracking-[-0.02em] text-[#111111] sm:text-[40px] lg:text-[46px] xl:text-[52px]">
                    {current.title[lang]}
                  </h1>

                  <p className="mt-4 max-w-md text-[14.5px] leading-[1.78] font-normal text-[#555555] sm:text-[15.5px]">
                    {current.story[lang]}
                  </p>

                  {metaLabel && (
                    <p className="mt-5 border-l-2 border-[#C48F56]/55 pl-3 text-[12px] leading-relaxed font-normal tracking-[0.03em] text-[#77746D]">
                      {metaLabel}
                    </p>
                  )}

                  <div className="mt-7 flex flex-wrap items-center gap-3 sm:gap-3.5">
                    <button
                      type="button"
                      onClick={() => onSelectPhoto(current)}
                      className="group inline-flex items-center gap-2 rounded-full bg-[#111111] px-6 py-3 text-[11.5px] font-semibold tracking-[0.18em] text-white uppercase transition-all duration-300 hover:bg-[#C48F56] cursor-pointer"
                    >
                      <span>{UI_COPY.hero.viewWork[lang]}</span>
                      <ChevronRight
                        className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                        strokeWidth={2.2}
                      />
                    </button>

                    <a
                      href="#tac-pham"
                      className="inline-flex items-center rounded-full border border-[#D7D3CA] bg-white px-5 py-3 text-[11.5px] font-semibold tracking-[0.16em] text-[#222222] uppercase transition-all duration-300 hover:border-[#C48F56] hover:text-[#A97741]"
                    >
                      {UI_COPY.hero.collection[lang]}
                    </a>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Circular SVG Progress Ring Slide Selectors */}
            {total > 1 && (
              <div className="mt-8 border-t border-[#E6E3DC] pt-6 sm:mt-10">
                <div
                  className="flex flex-wrap items-center gap-2.5 sm:gap-3"
                  role="tablist"
                  aria-label={UI_COPY.hero.slideTablist[lang]}
                >
                  {photos.map((photo, idx) => {
                    const isActive = idx === safeIndex
                    const label = String(idx + 1).padStart(2, '0')
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`${label}: ${photo.title[lang]}`}
                        onClick={() => void transitionTo(idx)}
                        className={`group relative flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white shadow-[0_2px_10px_rgba(17,17,17,0.06)]'
                            : 'hover:bg-black/[0.04]'
                        }`}
                      >
                        <svg
                          viewBox="0 0 40 40"
                          className="absolute inset-0 h-full w-full -rotate-90"
                        >
                          <circle
                            cx="20"
                            cy="20"
                            r={RING_RADIUS}
                            fill="none"
                            stroke="rgba(17,17,17,0.14)"
                            strokeWidth="1.5"
                          />
                          {isActive && (
                            <circle
                              key={`${cycleKey}-${slideDurationMs}`}
                              cx="20"
                              cy="20"
                              r={RING_RADIUS}
                              fill="none"
                              stroke="#C48F56"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeDasharray={RING_CIRCUMFERENCE}
                              className="hero-ring-progress"
                              style={{
                                animationDuration: `${slideDurationMs}ms`,
                                animationPlayState: isAnimating
                                  ? 'running'
                                  : 'paused',
                              }}
                            />
                          )}
                        </svg>
                        <span
                          className={`relative text-[11px] font-semibold tracking-[0.04em] transition-colors ${
                            isActive
                              ? 'text-[#111111]'
                              : 'text-[#848179] group-hover:text-[#111111]'
                          }`}
                        >
                          {label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Mobile Floating Bottom Task Bar (Latest YouTube / Facebook Mobile Style) */}
      <div
        role="navigation"
        aria-label={UI_COPY.hero.slideTablist[lang]}
        className="fixed bottom-2 left-1/2 z-30 w-[calc(100%-2.5rem)] max-w-[300px] -translate-x-1/2 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-2 items-center gap-1 rounded-full border border-white/80 bg-white/86 p-1 shadow-[0_10px_30px_-8px_rgba(17,17,17,0.20),0_2px_8px_rgba(17,17,17,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-black/[0.06] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => onSelectPhoto(current)}
            className="flex flex-col items-center justify-center gap-[2px] rounded-full bg-[#C48F56] px-3 py-1.5 text-white shadow-[0_4px_12px_rgba(196,143,86,0.35)] transition-all duration-200 hover:bg-[#B56B27] active:scale-[0.96] cursor-pointer"
          >
            <Eye className="h-[15px] w-[15px]" strokeWidth={2} />
            <span className="text-[9.5px] leading-tight font-semibold tracking-[0.05em] uppercase">
              {UI_COPY.hero.viewWork[lang]}
            </span>
          </button>

          <a
            href="#tac-pham"
            className="flex flex-col items-center justify-center gap-[2px] rounded-full px-3 py-1.5 text-[#2A2825] transition-all duration-200 hover:bg-[#C48F56]/10 active:scale-[0.96]"
          >
            <Images className="h-[15px] w-[15px] text-[#B56B27]" strokeWidth={2} />
            <span className="text-[9.5px] leading-tight font-semibold tracking-[0.05em] uppercase">
              {UI_COPY.hero.collection[lang]}
            </span>
          </a>
        </div>
      </div>
    </section>
  )
}
