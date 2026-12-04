import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react'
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

const KEN_BURNS_VARIANTS = [
  { initial: { scale: 1.09, x: '-1.2%', y: '-0.6%' }, animate: { scale: 1.01, x: '0.8%', y: '0.5%' } },
  { initial: { scale: 1.01, x: '0.8%', y: '0.4%' }, animate: { scale: 1.08, x: '-1.0%', y: '-0.6%' } },
  { initial: { scale: 1.08, x: '0.5%', y: '-1.0%' }, animate: { scale: 1.0, x: '-0.6%', y: '0.7%' } },
  { initial: { scale: 1.02, x: '-0.9%', y: '0.7%' }, animate: { scale: 1.09, x: '0.7%', y: '-0.5%' } },
]

const RING_RADIUS = 17
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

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

  const total = photos.length
  const safeIndex = total > 0 ? activeIndex % total : 0
  const current = photos[safeIndex] ?? photos[0]
  const nextSlide = photos[(safeIndex + 1) % Math.max(total, 1)]
  const resolvedCurrentSrc = useResolvedMediaUrl(current?.src)
  const resolvedCurrentThumb = useResolvedMediaUrl(current?.thumbSrc)
  const resolvedNextSrc = useResolvedMediaUrl(nextSlide?.src)
  const heroImgRef = useRef<HTMLImageElement>(null)
  const [currentLoaded, setCurrentLoaded] = useState<boolean>(() =>
    isImageLoaded(resolvedCurrentSrc)
  )

  useLayoutEffect(() => {
    if (!resolvedCurrentSrc) {
      setCurrentLoaded(false)
      return
    }
    if (isImageLoaded(resolvedCurrentSrc)) {
      setCurrentLoaded(true)
      return
    }
    const el = heroImgRef.current
    if (el && el.complete && el.naturalWidth > 0) {
      markImageLoaded(resolvedCurrentSrc)
      setCurrentLoaded(true)
      return
    }
    setCurrentLoaded(false)
  }, [resolvedCurrentSrc])

  // Warm browser image cache for the upcoming slide immediately
  useEffect(() => {
    if (!resolvedNextSrc) return
    void preloadImage(resolvedNextSrc)
  }, [resolvedNextSrc])

  // Quietly warm remaining hero slides so crossfades are zero-flash
  useEffect(() => {
    if (photos.length <= 1) return
    const timer = window.setTimeout(() => {
      preloadImages(photos.map((p) => p.src))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [photos])

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % total)
    setCycleKey((k) => k + 1)
  }, [total])

  const goTo = useCallback((idx: number) => {
    setActiveIndex(idx)
    setCycleKey((k) => k + 1)
  }, [])

  useEffect(() => {
    if (!isMotionPlaying || isPausedByHover || total <= 1) return
    const timer = window.setInterval(goNext, slideDurationMs)
    return () => window.clearInterval(timer)
  }, [isMotionPlaying, isPausedByHover, total, goNext, slideDurationMs])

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
  const kenBurns = KEN_BURNS_VARIANTS[safeIndex % KEN_BURNS_VARIANTS.length]
  const isAnimating = isMotionPlaying && !isPausedByHover
  const heroBackdrop =
    resolvedCurrentThumb && resolvedCurrentThumb !== resolvedCurrentSrc
      ? resolvedCurrentThumb
      : current.blurDataUrl || ''
  const hasBackdrop = Boolean(heroBackdrop)

  return (
    <section
      id="trang-chu"
      className="relative h-screen min-h-[640px] max-h-[1040px] w-full overflow-hidden bg-[#181A1D]"
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
    >
      {/* Full-Bleed Autonomous Crossfade + Ken Burns Photography Backdrop */}
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={current.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 bg-[#181A1D]"
        >
          {hasBackdrop && (
            <img
              src={heroBackdrop}
              alt=""
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none transition-opacity duration-500 delay-200 ${
                currentLoaded ? 'opacity-0' : 'opacity-100'
              } ${
                resolvedCurrentThumb && resolvedCurrentThumb !== resolvedCurrentSrc
                  ? ''
                  : 'scale-105 blur-xl'
              }`}
            />
          )}
          <motion.img
            ref={heroImgRef}
            src={resolvedCurrentSrc || current.blurDataUrl || ''}
            alt={current.title[lang]}
            loading="eager"
            decoding={safeIndex === 0 ? 'sync' : 'async'}
            fetchPriority="high"
            onLoad={() => {
              markImageLoaded(resolvedCurrentSrc)
              setCurrentLoaded(true)
            }}
            onError={() => setCurrentLoaded(true)}
            initial={isMotionPlaying ? kenBurns.initial : { scale: 1.02, x: 0, y: 0 }}
            animate={isMotionPlaying ? kenBurns.animate : { scale: 1.02, x: 0, y: 0 }}
            transition={{
              duration: slideDurationMs / 1000 + 1.4,
              ease: 'linear',
            }}
            className={`relative z-[1] h-full w-full object-cover object-center select-none transition-opacity duration-300 ${
              !currentLoaded && hasBackdrop ? 'opacity-0' : 'opacity-100'
            }`}
          />
        </motion.div>
      </AnimatePresence>

      {/* Editorial Contrast Scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-transparent"
      />

      {/* Left-Edge Vertical Social Strip */}
      <div className="absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center gap-4 lg:flex xl:left-8">
        <div className="writing-vertical-rl flex items-center gap-4 text-[11px] font-medium tracking-[0.18em] text-white/80">
          <a
            href={brand.instagram}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#C48F56]"
          >
            instagram
          </a>
          <span className="h-1 w-1 rounded-full bg-[#C48F56]" />
          <a
            href={brand.facebook}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#C48F56]"
          >
            facebook
          </a>
          <span className="h-1 w-1 rounded-full bg-[#C48F56]" />
          <a
            href={`mailto:${brand.email}`}
            className="transition-colors hover:text-[#C48F56]"
          >
            email
          </a>
        </div>
      </div>

      {/* Bottom-Left Hero Editorial Overlay + Circular SVG Progress Controls */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1400px] flex-col justify-end px-6 pb-12 sm:px-10 sm:pb-16 lg:px-20 lg:pb-16">
        <div className="max-w-xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${current.id}-${lang}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="inline-block text-[11px] font-semibold tracking-[0.22em] text-[#C48F56] uppercase">
                {categoryLabel}
              </span>

              <h1 className="mt-3 text-[34px] leading-[1.15] font-bold tracking-[-0.015em] text-white sm:text-[46px] lg:text-[54px]">
                {current.title[lang]}
              </h1>

              <p className="mt-4 max-w-lg text-[14.5px] leading-[1.75] font-light text-white/85 sm:text-[15.5px]">
                {current.story[lang]}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-6">
                <button
                  type="button"
                  onClick={() => onSelectPhoto(current)}
                  className="group inline-flex items-center gap-2 text-[12px] font-semibold tracking-[0.18em] text-[#C48F56] uppercase transition-colors hover:text-white cursor-pointer"
                >
                  <span>{UI_COPY.hero.viewWork[lang]}</span>
                  <ChevronRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                    strokeWidth={2.2}
                  />
                </button>

                <a
                  href="#tac-pham"
                  className="text-[12px] font-medium tracking-[0.16em] text-white/75 uppercase transition-colors hover:text-white"
                >
                  {UI_COPY.hero.collection[lang]}
                </a>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Circular SVG Progress Ring Slide Selectors */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t border-white/15 pt-6 sm:mt-12">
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
                  onClick={() => goTo(idx)}
                  className="relative flex h-10 w-10 items-center justify-center rounded-full cursor-pointer group"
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
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="1.5"
                    />
                    {isActive && (
                      <motion.circle
                        key={`${cycleKey}-${isAnimating}`}
                        cx="20"
                        cy="20"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="#C48F56"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        initial={{ strokeDashoffset: RING_CIRCUMFERENCE }}
                        animate={{
                          strokeDashoffset: isAnimating ? 0 : RING_CIRCUMFERENCE * 0.25,
                        }}
                        transition={
                          isAnimating
                            ? { duration: slideDurationMs / 1000, ease: 'linear' }
                            : { duration: 0.3 }
                        }
                      />
                    )}
                  </svg>
                  <span
                    className={`relative text-[11px] font-semibold tracking-[0.04em] transition-colors ${
                      isActive
                        ? 'text-[#C48F56]'
                        : 'text-white/70 group-hover:text-white'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              )
            })}
          </div>

          <p className="hidden text-[12px] font-light tracking-[0.04em] text-white/70 sm:block">
            {current.location[lang]} · {current.camera} · {current.lens}
          </p>
        </div>
      </div>
    </section>
  )
}
