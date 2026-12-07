import { useEffect, useState, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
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
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 flex flex-col bg-white/98 backdrop-blur-md"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4 sm:px-10">
            <div className="flex items-center gap-3 text-[12px]">
              <span className="font-semibold text-[#111111]">
                {String(currentIndex + 1).padStart(2, '0')} /{' '}
                {String(photos.length).padStart(2, '0')}
              </span>
              <span className="h-1 w-1 rounded-full bg-[#C48F56]" />
              <span className="font-medium tracking-[0.12em] text-[#C48F56] uppercase">
                {categoryLabel}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                className={`inline-flex items-center gap-2 border px-4 py-2 text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                  autoPlay
                    ? 'border-[#C48F56] bg-[#C48F56] text-white'
                    : 'border-[#DCDCDC] bg-white text-[#111111] hover:border-[#C48F56]'
                }`}
              >
                {autoPlay ? (
                  <>
                    <Pause className="h-3.5 w-3.5" strokeWidth={2} />
                    {UI_COPY.lightbox.stopSlideshow[lang]}
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" strokeWidth={2} />
                    {UI_COPY.lightbox.startSlideshow[lang]}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label={UI_COPY.lightbox.close[lang]}
                className="inline-flex h-9 w-9 items-center justify-center border border-[#DCDCDC] bg-white text-[#111111] transition-colors hover:border-[#111111] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {/* Viewing Canvas */}
          <div className="relative flex flex-1 flex-col items-center justify-center overflow-y-auto px-5 py-6 sm:px-14 lg:flex-row lg:gap-12">
            <button
              type="button"
              onClick={goPrev}
              aria-label={UI_COPY.lightbox.prev[lang]}
              className="fixed left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#E5E5E5] bg-white/95 text-[#111111] shadow-xs transition-colors hover:border-[#C48F56] hover:text-[#C48F56] sm:left-6 cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.8} />
            </button>

            <div className="relative flex max-h-[68vh] max-w-4xl items-center justify-center lg:max-h-[78vh]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePhoto.id}
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.985 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="relative overflow-hidden bg-[#F0F0F0] shadow-[0_24px_60px_rgba(0,0,0,0.12)]"
                >
                  <SmartImage
                    src={activePhoto.src}
                    placeholderSrc={activePhoto.thumbSrc}
                    blurDataUrl={activePhoto.blurDataUrl}
                    priority
                    alt={activePhoto.title[lang]}
                    className="max-h-[60vh] w-auto object-contain sm:max-h-[68vh] lg:max-h-[74vh]"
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

            <aside className="mt-6 w-full max-w-md px-2 text-left lg:mt-0 lg:w-80 lg:shrink-0">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`meta-${activePhoto.id}-${lang}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.35 }}
                >
                  <span className="text-[11px] font-semibold tracking-[0.18em] text-[#C48F56] uppercase">
                    {categoryLabel}
                  </span>
                  <h2 className="mt-2 text-[26px] leading-snug font-bold text-[#111111]">
                    {activePhoto.title[lang]}
                  </h2>
                  <div className="mt-3 h-[2px] w-9 bg-[#C48F56]" />
                  <p className="mt-4 text-[14px] leading-[1.8] font-light text-[#555555]">
                    {activePhoto.story[lang]}
                  </p>

                  <dl className="mt-6 space-y-2.5 border-t border-[#E5E5E5] pt-5 text-[12.5px]">
                    {(activePhoto.location[lang] || activePhoto.year) && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8E8E8E]">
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
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8E8E8E]">
                          {UI_COPY.lightbox.camera[lang]}
                        </dt>
                        <dd className="text-right font-medium text-[#111111]">
                          {activePhoto.camera}
                        </dd>
                      </div>
                    )}
                    {activePhoto.lens && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8E8E8E]">
                          {UI_COPY.lightbox.lens[lang]}
                        </dt>
                        <dd className="text-right font-medium text-[#111111]">
                          {activePhoto.lens}
                        </dd>
                      </div>
                    )}
                    {activePhoto.settings && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8E8E8E]">
                          {UI_COPY.lightbox.settings[lang]}
                        </dt>
                        <dd className="text-right font-medium text-[#111111]">
                          {activePhoto.settings}
                        </dd>
                      </div>
                    )}
                  </dl>
                </motion.div>
              </AnimatePresence>
            </aside>

            <button
              type="button"
              onClick={goNext}
              aria-label={UI_COPY.lightbox.next[lang]}
              className="fixed right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#E5E5E5] bg-white/95 text-[#111111] shadow-xs transition-colors hover:border-[#C48F56] hover:text-[#C48F56] sm:right-6 cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.8} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
