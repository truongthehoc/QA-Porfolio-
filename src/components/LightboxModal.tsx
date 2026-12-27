import { useEffect, useState, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Aperture,
  Camera,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  UI_COPY,
  type Language,
  type PhotoItem,
} from '../data/portfolio'
import { usePortfolio } from '../context/PortfolioContext'
import {
  preloadImage,
  SmartImage,
  useResolvedMediaUrl,
} from './SmartImage'

interface LightboxModalProps {
  photos: PhotoItem[]
  lang: Language
  activePhoto: PhotoItem | null
  initialAutoPlay?: boolean
  onClose: () => void
  onSelectPhoto: (photo: PhotoItem) => void
}

const LIGHTBOX_AUTOPLAY_MS = 4600

export function LightboxModal({
  photos,
  lang,
  activePhoto,
  initialAutoPlay = false,
  onClose,
  onSelectPhoto,
}: LightboxModalProps) {
  const { state } = usePortfolio()
  const [autoPlay, setAutoPlay] = useState(false)

  useEffect(() => {
    if (activePhoto) {
      setAutoPlay(initialAutoPlay)
    } else {
      setAutoPlay(false)
    }
  }, [activePhoto, initialAutoPlay])

  const currentIndex = activePhoto
    ? photos.findIndex((p) => p.id === activePhoto.id)
    : -1

  // Preload next & previous full-res images for instantaneous Lightbox transitions
  const nextPhoto =
    currentIndex >= 0 && photos.length > 1
      ? photos[(currentIndex + 1) % photos.length]
      : undefined
  const prevPhoto =
    currentIndex >= 0 && photos.length > 1
      ? photos[(currentIndex - 1 + photos.length) % photos.length]
      : undefined
  const resolvedNextLightboxSrc = useResolvedMediaUrl(nextPhoto?.src)
  const resolvedPrevLightboxSrc = useResolvedMediaUrl(prevPhoto?.src)
  useEffect(() => {
    if (resolvedNextLightboxSrc) void preloadImage(resolvedNextLightboxSrc)
    if (resolvedPrevLightboxSrc) void preloadImage(resolvedPrevLightboxSrc)
  }, [resolvedNextLightboxSrc, resolvedPrevLightboxSrc])

  const goNext = useCallback(() => {
    if (photos.length === 0 || currentIndex < 0) return
    const nextIdx = (currentIndex + 1) % photos.length
    onSelectPhoto(photos[nextIdx])
  }, [photos, currentIndex, onSelectPhoto])

  const goPrev = useCallback(() => {
    if (photos.length === 0 || currentIndex < 0) return
    const prevIdx = (currentIndex - 1 + photos.length) % photos.length
    onSelectPhoto(photos[prevIdx])
  }, [photos, currentIndex, onSelectPhoto])

  useEffect(() => {
    if (!activePhoto) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') goNext()
      else if (e.key === 'ArrowLeft') goPrev()
      else if (e.key === ' ') {
        e.preventDefault()
        setAutoPlay((v) => !v)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activePhoto, onClose, goNext, goPrev])

  useEffect(() => {
    if (!activePhoto || !autoPlay) return
    const timer = window.setInterval(goNext, LIGHTBOX_AUTOPLAY_MS)
    return () => window.clearInterval(timer)
  }, [activePhoto, autoPlay, goNext])

  const categoryLabel = activePhoto
    ? state.categories.find((c) => c.id === activePhoto.category)?.shortLabel[lang] ??
      ''
    : ''

  const hasMeta = Boolean(
    activePhoto &&
      (activePhoto.location[lang] ||
        activePhoto.year ||
        activePhoto.camera ||
        activePhoto.lens ||
        activePhoto.settings)
  )

  return (
    <AnimatePresence>
      {activePhoto && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title[lang]}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#FAF9F6]/96 backdrop-blur-xl"
        >
          {/* Soft Frosted Top Bar (Single-line on Mobile & Desktop) */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#EAE6DE] bg-white/80 px-4 py-3 backdrop-blur-md sm:px-8 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <span className="shrink-0 whitespace-nowrap rounded-full border border-[#EAE4D9] bg-[#F5F2EC] px-3 py-1 text-[11px] font-semibold tracking-[0.1em] text-[#111111] tabular-nums">
                {String(currentIndex + 1).padStart(2, '0')} /{' '}
                {String(photos.length).padStart(2, '0')}
              </span>
              {categoryLabel && (
                <>
                  <span className="hidden h-1 w-1 shrink-0 rounded-full bg-[#C48F56] sm:inline-block" />
                  <span className="hidden truncate text-[11px] font-semibold tracking-[0.14em] text-[#B56B27] uppercase sm:inline">
                    {categoryLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[10.5px] font-semibold tracking-[0.1em] uppercase shadow-[0_2px_10px_rgba(17,17,17,0.05)] transition-all duration-300 active:scale-[0.97] sm:gap-2 sm:px-4 sm:text-[11px] sm:tracking-[0.12em] cursor-pointer ${
                  autoPlay
                    ? 'border-[#C48F56] bg-[#C48F56] text-white shadow-[0_6px_18px_rgba(196,143,86,0.34)] hover:border-[#B56B27] hover:bg-[#B56B27]'
                    : 'border-[#E2DCD2] bg-white text-[#222222] hover:border-[#C48F56] hover:text-[#B56B27]'
                }`}
              >
                {autoPlay ? (
                  <>
                    <Pause className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span className="sm:hidden">
                      {lang === 'vi' ? 'Tạm dừng' : 'Pause'}
                    </span>
                    <span className="hidden sm:inline">
                      {UI_COPY.lightbox.stopSlideshow[lang]}
                    </span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 shrink-0 fill-current" strokeWidth={1.8} />
                    <span className="sm:hidden">
                      {lang === 'vi' ? 'Trình chiếu' : 'Slideshow'}
                    </span>
                    <span className="hidden sm:inline">
                      {UI_COPY.lightbox.startSlideshow[lang]}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label={UI_COPY.lightbox.close[lang]}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E2DCD2] bg-white text-[#222222] shadow-[0_2px_10px_rgba(17,17,17,0.05)] transition-all duration-300 hover:border-[#C48F56] hover:bg-[#C48F56] hover:text-white active:scale-[0.95] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Viewing Canvas */}
          <div className="relative flex flex-1 flex-col items-center overflow-y-auto px-4 pt-5 pb-10 sm:px-14 sm:py-8 lg:flex-row lg:justify-center lg:gap-12">
            {/* Soft Circular Left Arrow */}
            {photos.length > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label={UI_COPY.lightbox.prev[lang]}
                className="fixed left-2.5 top-[42%] z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-white/85 text-[#111111] shadow-[0_8px_24px_rgba(17,17,17,0.12)] backdrop-blur-md transition-all duration-300 hover:border-[#C48F56] hover:bg-[#C48F56] hover:text-white active:scale-[0.94] sm:left-6 sm:top-1/2 sm:h-11 sm:w-11 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.9} />
              </button>
            )}

            {/* Rounded Photo Showcase */}
            <div className="relative flex w-full max-w-4xl shrink-0 items-center justify-center lg:w-auto lg:max-h-[80vh]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePhoto.id}
                  initial={{ opacity: 0, scale: 0.985, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.985, y: -6 }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                  className="relative overflow-hidden rounded-2xl bg-[#ECE8E0] shadow-[0_24px_64px_-18px_rgba(17,17,17,0.24)] ring-1 ring-white/80"
                >
                  <SmartImage
                    src={activePhoto.src}
                    placeholderSrc={activePhoto.thumbSrc}
                    blurDataUrl={activePhoto.blurDataUrl}
                    priority
                    alt={activePhoto.title[lang]}
                    className="block max-h-[60vh] w-auto max-w-full object-contain sm:max-h-[68vh] lg:max-h-[76vh]"
                  />
                  {autoPlay && (
                    <div className="absolute inset-x-0 bottom-0 h-[3px] bg-black/15">
                      <motion.div
                        key={`progress-${activePhoto.id}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: LIGHTBOX_AUTOPLAY_MS / 1000,
                          ease: 'linear',
                        }}
                        style={{ transformOrigin: 'left center' }}
                        className="h-full bg-[#C48F56]"
                      />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Soft Rounded Metadata Card */}
            <aside className="mt-5 w-full max-w-md shrink-0 lg:mt-0 lg:w-[340px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`meta-${activePhoto.id}-${lang}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-2xl border border-[#EAE5DC] bg-white/88 p-5 text-left shadow-[0_14px_38px_-22px_rgba(17,17,17,0.14)] backdrop-blur-md sm:p-6"
                >
                  {categoryLabel && (
                    <span className="inline-flex items-center rounded-full bg-[#C48F56]/12 px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#B56B27] uppercase">
                      {categoryLabel}
                    </span>
                  )}

                  <h2 className="mt-3 text-[23px] leading-snug font-bold tracking-[-0.015em] text-[#111111] sm:text-[26px]">
                    {activePhoto.title[lang]}
                  </h2>

                  <div className="mt-3 h-[2px] w-9 rounded-full bg-[#C48F56]" />

                  {activePhoto.story[lang] && (
                    <p className="mt-3.5 text-[13.5px] leading-[1.8] font-normal text-[#5A5650] sm:text-[14px]">
                      {activePhoto.story[lang]}
                    </p>
                  )}

                  {hasMeta && (
                    <dl className="mt-5 space-y-2.5 border-t border-[#EEEAE2] pt-4 text-[12.5px]">
                      {(activePhoto.location[lang] || activePhoto.year) && (
                        <div className="flex items-start justify-between gap-3 rounded-xl bg-[#FAF8F4] px-3 py-2">
                          <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#857F75]">
                            <MapPin className="h-3.5 w-3.5 text-[#C48F56]" strokeWidth={1.9} />
                            {UI_COPY.lightbox.location[lang]}
                          </dt>
                          <dd className="text-right font-medium text-[#111111]">
                            {[activePhoto.location[lang], activePhoto.year]
                              .filter(Boolean)
                              .join(', ')}
                          </dd>
                        </div>
                      )}
                      {activePhoto.camera && (
                        <div className="flex items-start justify-between gap-3 rounded-xl bg-[#FAF8F4] px-3 py-2">
                          <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#857F75]">
                            <Camera className="h-3.5 w-3.5 text-[#C48F56]" strokeWidth={1.9} />
                            {UI_COPY.lightbox.camera[lang]}
                          </dt>
                          <dd className="text-right font-medium text-[#111111]">
                            {activePhoto.camera}
                          </dd>
                        </div>
                      )}
                      {activePhoto.lens && (
                        <div className="flex items-start justify-between gap-3 rounded-xl bg-[#FAF8F4] px-3 py-2">
                          <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#857F75]">
                            <Aperture className="h-3.5 w-3.5 text-[#C48F56]" strokeWidth={1.9} />
                            {UI_COPY.lightbox.lens[lang]}
                          </dt>
                          <dd className="text-right font-medium text-[#111111]">
                            {activePhoto.lens}
                          </dd>
                        </div>
                      )}
                      {activePhoto.settings && (
                        <div className="flex items-start justify-between gap-3 rounded-xl bg-[#FAF8F4] px-3 py-2">
                          <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#857F75]">
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#C48F56]" strokeWidth={1.9} />
                            {UI_COPY.lightbox.settings[lang]}
                          </dt>
                          <dd className="text-right font-medium text-[#111111]">
                            {activePhoto.settings}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                </motion.div>
              </AnimatePresence>
            </aside>

            {/* Soft Circular Right Arrow */}
            {photos.length > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label={UI_COPY.lightbox.next[lang]}
                className="fixed right-2.5 top-[42%] z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-white/85 text-[#111111] shadow-[0_8px_24px_rgba(17,17,17,0.12)] backdrop-blur-md transition-all duration-300 hover:border-[#C48F56] hover:bg-[#C48F56] hover:text-white active:scale-[0.94] sm:right-6 sm:top-1/2 sm:h-11 sm:w-11 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.9} />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
