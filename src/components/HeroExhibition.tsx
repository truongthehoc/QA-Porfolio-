import { useState, useEffect, useCallback, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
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
const CROSSFADE_MS = 850

interface HeroSlideLayerProps {
  photo: PhotoItem
  lang: Language
  slideIndex: number
  isIncoming: boolean
  isVisible: boolean
  showBlurBackdrop: boolean
  isMotionPlaying: boolean
  slideDurationMs: number
}

function HeroSlideLayer({
  photo,
  lang,
  slideIndex,
  isIncoming,
  isVisible,
  showBlurBackdrop,
  isMotionPlaying,
  slideDurationMs,
}: HeroSlideLayerProps) {
  const resolvedSrc = useResolvedMediaUrl(photo.src)
  const kbVariant = slideIndex % 4

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        zIndex: isIncoming ? 2 : 1,
        opacity: isVisible ? 1 : 0,
        transition: isIncoming
          ? `opacity ${CROSSFADE_MS}ms cubic-bezier(0.25, 0.1, 0.25, 1)`
          : 'none',
        willChange: isIncoming ? 'opacity' : 'auto',
        ...(showBlurBackdrop && photo.blurDataUrl
          ? {
              backgroundImage: `url("${photo.blurDataUrl}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {}),
      }}
    >
      <img
        src={resolvedSrc || photo.blurDataUrl || ''}
        alt={photo.title[lang]}
        loading="eager"
        decoding="async"
        fetchPriority={slideIndex === 0 ? 'high' : 'auto'}
        onLoad={() => markImageLoaded(resolvedSrc)}
        className={`h-full w-full object-cover object-center select-none ${
          isMotionPlaying ? `hero-kb-motion hero-kb-${kbVariant}` : ''
        }`}
        style={
          isMotionPlaying
            ? {
                animationDuration: `${slideDurationMs + CROSSFADE_MS * 2}ms`,
                animationPlayState: 'running',
              }
            : { transform: 'scale(1.02)' }
        }
      />
    </div>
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
  const [outgoingId, setOutgoingId] = useState<string | null>(null)
  const [enteringReady, setEnteringReady] = useState(true)
  const [isPausedByHover, setIsPausedByHover] = useState(false)
  const [cycleKey, setCycleKey] = useState(0)

  const transitionTokenRef = useRef(0)
  const cleanupTimerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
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

  // Cleanup pending timers/raf on unmount
  useEffect(() => {
    return () => {
      transitionTokenRef.current += 1
      if (cleanupTimerRef.current !== null) {
        window.clearTimeout(cleanupTimerRef.current)
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  const transitionTo = useCallback(
    async (targetIdx: number) => {
      if (total <= 1) return
      const normalizedIdx = ((targetIdx % total) + total) % total
      if (normalizedIdx === safeIndex) return

      const token = ++transitionTokenRef.current
      const targetPhoto = photos[normalizedIdx]

      // Ensure target image is decoded before starting the crossfade
      if (targetPhoto?.src && !isImageLoaded(targetPhoto.src)) {
        await Promise.race([
          preloadImage(targetPhoto.src),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1400)),
        ])
      }

      if (token !== transitionTokenRef.current) return

      if (cleanupTimerRef.current !== null) {
        window.clearTimeout(cleanupTimerRef.current)
        cleanupTimerRef.current = null
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }

      const prevId = photos[safeIndex]?.id ?? null
      setOutgoingId(prevId)
      setEnteringReady(false)
      setActiveIndex(normalizedIdx)
      setCycleKey((k) => k + 1)

      // Commit opacity:0 on the incoming slide first, then smoothly fade to opacity:1
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = window.requestAnimationFrame(() => {
          setEnteringReady(true)
        })
      })

      cleanupTimerRef.current = window.setTimeout(() => {
        setOutgoingId(null)
        cleanupTimerRef.current = null
      }, CROSSFADE_MS + 80)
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
        className="relative flex h-[72vh] min-h-[500px] w-full items-center justify-center bg-gradient-to-b from-[#26292E] via-[#1E2025] to-[#17191D] px-6 text-center text-white"
      >
        <div className="max-w-xl">
          <div className="mx-auto h-[2px] w-12 bg-[#C48F56]" />
          <h1 className="mt-5 text-[34px] font-bold tracking-[0.1em] text-[#E8A864] uppercase sm:text-[46px]">
            {brand.name}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed font-light text-white/75">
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

  const outgoingPhoto =
    outgoingId && outgoingId !== current.id
      ? photos.find((p) => p.id === outgoingId) ?? null
      : null
  const outgoingIdx = outgoingPhoto
    ? photos.findIndex((p) => p.id === outgoingPhoto.id)
    : -1

  // Keep steady outgoing slide at z-1 (opacity:1) while incoming slide fades 0->1 at z-2
  const slideLayers: Array<{
    photo: PhotoItem
    slideIndex: number
    isIncoming: boolean
    isVisible: boolean
  }> = []

  if (outgoingPhoto) {
    slideLayers.push({
      photo: outgoingPhoto,
      slideIndex: outgoingIdx >= 0 ? outgoingIdx : 0,
      isIncoming: false,
      isVisible: true,
    })
  }

  slideLayers.push({
    photo: current,
    slideIndex: safeIndex,
    isIncoming: Boolean(outgoingPhoto),
    isVisible: outgoingPhoto ? enteringReady : true,
  })

  return (
    <section
      id="trang-chu"
      className="relative h-screen min-h-[640px] max-h-[1040px] w-full overflow-hidden bg-[#181A1D]"
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
    >
      {/* Full-Bleed Zero-Flash Layered Crossfade + GPU Ken Burns Backdrop */}
      <div className="absolute inset-0">
        {slideLayers.map((layer) => (
          <HeroSlideLayer
            key={layer.photo.id}
            photo={layer.photo}
            lang={lang}
            slideIndex={layer.slideIndex}
            isIncoming={layer.isIncoming}
            isVisible={layer.isVisible}
            showBlurBackdrop={!outgoingPhoto}
            isMotionPlaying={isMotionPlaying}
            slideDurationMs={slideDurationMs}
          />
        ))}
      </div>

      {/* Editorial Contrast Scrims (gentle overall vignette, preserves vibrant subject) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-b from-black/40 via-black/5 to-black/60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-tr from-black/50 via-black/15 to-transparent"
      />

      {/* Left-Edge Vertical Social Strip */}
      <div className="absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center gap-4 lg:flex xl:left-8">
        <div className="writing-vertical-rl flex items-center gap-4 rounded-full border border-white/15 bg-black/30 px-2 py-4 text-[11px] font-medium tracking-[0.18em] text-white/90 backdrop-blur-xs">
          <a
            href={brand.instagram}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#F5CB8E]"
          >
            instagram
          </a>
          <span className="h-1 w-1 rounded-full bg-[#E8B268]" />
          <a
            href={brand.facebook}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#F5CB8E]"
          >
            facebook
          </a>
          <span className="h-1 w-1 rounded-full bg-[#E8B268]" />
          <a
            href={`mailto:${brand.email}`}
            className="transition-colors hover:text-[#F5CB8E]"
          >
            email
          </a>
        </div>
      </div>

      {/* Bottom-Left Hero Editorial Overlay + Circular SVG Progress Controls */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1400px] flex-col justify-end px-6 pb-12 sm:px-10 sm:pb-16 lg:px-20 lg:pb-16">
        <div className="max-w-xl">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${current.id}-${lang}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              {categoryLabel && (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#E8B878]/40 bg-black/52 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.2em] text-[#F5CB8E] uppercase shadow-[0_4px_16px_rgba(0,0,0,0.24)] backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E8B268]" />
                  {categoryLabel}
                </span>
              )}

              <h1 className="mt-3.5 text-[34px] leading-[1.15] font-bold tracking-[-0.015em] text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.45)] sm:text-[46px] lg:text-[54px]">
                {current.title[lang]}
              </h1>

              <p className="mt-4 max-w-lg text-[14.5px] leading-[1.75] font-light text-white/92 [text-shadow:0_1px_12px_rgba(0,0,0,0.5)] sm:text-[15.5px]">
                {current.story[lang]}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onSelectPhoto(current)}
                  className="group inline-flex items-center gap-2 rounded-full border border-[#E8B878]/50 bg-black/58 px-5 py-2.5 text-[12px] font-semibold tracking-[0.18em] text-[#F6CE92] uppercase shadow-[0_6px_22px_rgba(0,0,0,0.28)] backdrop-blur-md transition-all duration-300 hover:border-[#C48F56] hover:bg-[#C48F56] hover:text-white cursor-pointer"
                >
                  <span>{UI_COPY.hero.viewWork[lang]}</span>
                  <ChevronRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                    strokeWidth={2.2}
                  />
                </button>

                <a
                  href="#tac-pham"
                  className="inline-flex items-center rounded-full border border-white/25 bg-black/42 px-4 py-2.5 text-[12px] font-medium tracking-[0.16em] text-white/95 uppercase shadow-[0_4px_16px_rgba(0,0,0,0.2)] backdrop-blur-md transition-all duration-300 hover:border-white/50 hover:bg-black/62 hover:text-white"
                >
                  {UI_COPY.hero.collection[lang]}
                </a>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Circular SVG Progress Ring Slide Selectors + Highlighted Metadata */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t border-white/20 pt-6 sm:mt-12">
          <div
            className="flex items-center gap-2.5 sm:gap-3"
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
                  className="group relative flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-xs transition-colors hover:bg-black/58 cursor-pointer"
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
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="1.5"
                    />
                    {isActive && (
                      <circle
                        key={`${cycleKey}-${slideDurationMs}`}
                        cx="20"
                        cy="20"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="#F5CB8E"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        className={total > 1 ? 'hero-ring-progress' : ''}
                        style={
                          total > 1
                            ? {
                                animationDuration: `${slideDurationMs}ms`,
                                animationPlayState: isAnimating
                                  ? 'running'
                                  : 'paused',
                              }
                            : { strokeDashoffset: 0 }
                        }
                      />
                    )}
                  </svg>
                  <span
                    className={`relative text-[11px] font-semibold tracking-[0.04em] transition-colors ${
                      isActive
                        ? 'text-[#F5CB8E]'
                        : 'text-white/85 group-hover:text-white'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              )
            })}
          </div>

          {metaLabel && (
            <p className="hidden rounded-full border border-white/22 bg-black/52 px-4 py-1.5 text-[12px] font-normal tracking-[0.04em] text-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.24)] backdrop-blur-md sm:inline-flex sm:items-center">
              {metaLabel}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
