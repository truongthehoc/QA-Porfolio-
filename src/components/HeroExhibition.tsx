import { useState, useEffect, useCallback, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react'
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

const PHOTO_TRANSITIONS = [
  // 0: Camera lens focus reveal
  {
    initial: { opacity: 0, scale: 1.045, filter: 'blur(10px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 0.97, filter: 'blur(6px)' },
  },
  // 1: Editorial horizontal glide
  {
    initial: { opacity: 0, x: 34, y: 6, scale: 0.97 },
    animate: { opacity: 1, x: 0, y: 0, scale: 1 },
    exit: { opacity: 0, x: -26, scale: 0.98 },
  },
  // 2: Silk frame aperture reveal
  {
    initial: {
      opacity: 0,
      scale: 1.03,
      clipPath: 'inset(5% 5% 5% 5% round 14px)',
    },
    animate: {
      opacity: 1,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0% round 12px)',
    },
    exit: { opacity: 0, scale: 0.975 },
  },
  // 3: Gentle float up with subtle organic tilt
  {
    initial: { opacity: 0, y: 24, rotate: -1.1, scale: 0.96 },
    animate: { opacity: 1, y: 0, rotate: 0, scale: 1 },
    exit: { opacity: 0, y: -16, rotate: 0.7, scale: 0.98 },
  },
  // 4: Soft bloom scale-in
  {
    initial: { opacity: 0, scale: 0.92, filter: 'blur(6px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 1.035, filter: 'blur(6px)' },
  },
] as const

function HeroFramedPhoto({
  photo,
  lang,
  isFirst,
  transitionIndex,
  onSelectPhoto,
}: {
  photo: PhotoItem
  lang: Language
  isFirst: boolean
  transitionIndex: number
  onSelectPhoto: (photo: PhotoItem) => void
}) {
  const resolvedSrc = useResolvedMediaUrl(photo.src)
  const variant = PHOTO_TRANSITIONS[transitionIndex % PHOTO_TRANSITIONS.length]

  return (
    <motion.div
      key={photo.id}
      initial={variant.initial}
      animate={variant.animate}
      exit={variant.exit}
      transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full w-full items-center justify-center"
    >
      <button
        type="button"
        onClick={() => onSelectPhoto(photo)}
        aria-label={`${UI_COPY.hero.viewWork[lang]}: ${photo.title[lang]}`}
        className="group relative inline-flex max-h-full max-w-full items-center justify-center rounded-xl bg-white/75 p-[4px] shadow-[0_22px_54px_-14px_rgba(17,17,17,0.28),0_4px_16px_rgba(17,17,17,0.08)] ring-1 ring-white/85 backdrop-blur-md transition-all duration-500 hover:shadow-[0_28px_68px_-14px_rgba(17,17,17,0.34),0_8px_22px_rgba(17,17,17,0.10)] sm:p-[5px] cursor-pointer"
      >
        <img
          src={resolvedSrc || photo.blurDataUrl || ''}
          alt={photo.title[lang]}
          loading="eager"
          decoding="async"
          fetchPriority={isFirst ? 'high' : 'auto'}
          onLoad={() => markImageLoaded(resolvedSrc)}
          className="block h-auto max-h-[min(calc(46vh-96px),340px)] w-auto max-w-full rounded-[9px] object-contain select-none sm:max-h-[min(calc(56vh-120px),440px)] lg:max-h-[min(calc(100vh-280px),620px)]"
        />

        {/* Subtle hover-only expand cue on the frame corner (never obscures the photo) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 bottom-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/88 text-[#111111] opacity-0 shadow-md ring-1 ring-white/80 backdrop-blur-md transition-all duration-300 group-hover:opacity-100 sm:right-3.5 sm:bottom-3.5"
        >
          <Maximize2 className="h-3.5 w-3.5" strokeWidth={2} />
        </span>
      </button>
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
      className="relative w-full overflow-hidden border-b border-[#EAE7E1] bg-[#FAF9F6] pt-[88px] pb-10 sm:pt-[96px] sm:pb-12 lg:flex lg:min-h-screen lg:max-h-[960px] lg:items-center lg:pt-[84px] lg:pb-8"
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
          {/* Adaptive Frosted-Glass Exhibition Stage (Top on Mobile, Right on Desktop) */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <div className="relative flex h-[46vh] min-h-[320px] max-h-[460px] w-full flex-col overflow-hidden rounded-2xl border border-white/75 bg-[#ECEAE4] shadow-[0_24px_60px_-24px_rgba(17,17,17,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)] ring-1 ring-black/[0.06] sm:h-[56vh] sm:max-h-[560px] lg:h-[calc(100vh-148px)] lg:min-h-[520px] lg:max-h-[760px]">
              {/* Vivid Crossfading Ambient Photo Layer Behind Clear Frosted Glass */}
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
                      initial={{ opacity: 0, scale: 1.14 }}
                      animate={{ opacity: 0.92, scale: 1.08 }}
                      exit={{ opacity: 0, scale: 1.04 }}
                      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 h-full w-full object-cover blur-xl saturate-140 brightness-105"
                    />
                  </AnimatePresence>

                  {/* Clearer Translucent Frosted Glass Surface + Subtle Specular Reflection */}
                  <div className="absolute inset-0 bg-white/18 backdrop-blur-xl backdrop-saturate-150" />
                  <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-white/14" />
                  <div className="absolute inset-0 rounded-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),inset_0_-1px_1px_rgba(17,17,17,0.06)]" />
                </div>
              )}

              {/* Uncropped Natural-Aspect-Ratio Framed Photograph */}
              <div className="relative z-10 flex min-h-0 flex-1 w-full items-center justify-center p-4 sm:p-7 lg:p-9">
                <AnimatePresence mode="wait" initial={false}>
                  <HeroFramedPhoto
                    key={current.id}
                    photo={current}
                    lang={lang}
                    isFirst={safeIndex === 0}
                    transitionIndex={cycleKey}
                    onSelectPhoto={onSelectPhoto}
                  />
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

          {/* Editorial Narrative & Controls Column (Bottom on Mobile, Left on Desktop) */}
          <div className="order-2 flex flex-col justify-between lg:order-1 lg:col-span-5 lg:py-4">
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
    </section>
  )
}
