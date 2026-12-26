import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { BookOpen, LayoutGrid, Play, Rows3, Shuffle } from 'lucide-react'
import {
  UI_COPY,
  type Language,
  type PhotoCategory,
  type PhotoItem,
} from '../data/portfolio'
import { usePortfolio } from '../context/PortfolioContext'
import type { CategoryItem } from '../types/cms'
import { buildRandomAlbumSpreads } from '../utils/albumSpreads'
import { SmartImage } from './SmartImage'

interface AutonomousGalleryProps {
  photos: PhotoItem[]
  lang: Language
  activeCategory: PhotoCategory
  onCategoryChange: (cat: PhotoCategory) => void
  isMotionPlaying: boolean
  onSelectPhoto: (photo: PhotoItem, startAutoPlay?: boolean) => void
}

interface KineticTrackProps {
  items: PhotoItem[]
  categories: CategoryItem[]
  lang: Language
  direction: 'left' | 'right'
  baseSpeedPxPerSec: number
  isMotionPlaying: boolean
  onSelectPhoto: (photo: PhotoItem) => void
  compactStrip?: boolean
}

function getCardSizeClasses(aspect: PhotoItem['aspect']) {
  switch (aspect) {
    case 'landscape':
      return 'w-[310px] sm:w-[410px] lg:w-[470px]'
    case 'square':
      return 'w-[250px] sm:w-[300px] lg:w-[340px]'
    case 'portrait':
    default:
      return 'w-[235px] sm:w-[285px] lg:w-[315px]'
  }
}

function getImageAspectClasses(aspect: PhotoItem['aspect']) {
  switch (aspect) {
    case 'landscape':
      return 'aspect-[3/2]'
    case 'square':
      return 'aspect-square'
    case 'portrait':
    default:
      return 'aspect-[3/4]'
  }
}

function KineticTrack({
  items,
  categories,
  lang,
  direction,
  baseSpeedPxPerSec,
  isMotionPlaying,
  onSelectPhoto,
  compactStrip = false,
}: KineticTrackProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const firstSetRef = useRef<HTMLDivElement>(null)

  const hoveredRef = useRef(false)
  const draggingRef = useRef(false)
  const pointerDownXRef = useRef(0)
  const dragLastXRef = useRef(0)
  const dragMovedRef = useRef(false)
  const offsetRef = useRef(0)
  const velocityRef = useRef(
    direction === 'left' ? -baseSpeedPxPerSec : baseSpeedPxPerSec
  )
  const setWidthRef = useRef(0)

  const repeatedBase = useMemo(() => {
    if (items.length === 0) return []
    const minItems = compactStrip ? 8 : 6
    const result: PhotoItem[] = []
    while (result.length < minItems) {
      result.push(...items)
    }
    return result
  }, [items, compactStrip])

  useEffect(() => {
    const measure = () => {
      if (firstSetRef.current) {
        const w = firstSetRef.current.getBoundingClientRect().width
        if (w > 0) {
          setWidthRef.current = w
          if (offsetRef.current === 0 && direction === 'right') {
            offsetRef.current = -w
          }
        }
      }
    }

    measure()
    const observer = new ResizeObserver(measure)
    if (firstSetRef.current) observer.observe(firstSetRef.current)
    window.addEventListener('resize', measure)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [repeatedBase, direction])

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const sign = direction === 'left' ? -1 : 1
      let targetSpeed = 0

      if (!prefersReduced && isMotionPlaying && !draggingRef.current) {
        targetSpeed = hoveredRef.current
          ? sign * baseSpeedPxPerSec * 0.14
          : sign * baseSpeedPxPerSec
      }

      const smoothing = 1 - Math.exp(-5.5 * dt)
      velocityRef.current += (targetSpeed - velocityRef.current) * smoothing

      if (!draggingRef.current) {
        offsetRef.current += velocityRef.current * dt
      }

      const setWidth = setWidthRef.current
      if (setWidth > 0) {
        offsetRef.current = ((offsetRef.current % setWidth) - setWidth) % setWidth
      }

      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${offsetRef.current.toFixed(2)}px, 0, 0)`
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [direction, baseSpeedPxPerSec, isMotionPlaying])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    draggingRef.current = true
    dragMovedRef.current = false
    pointerDownXRef.current = e.clientX
    dragLastXRef.current = e.clientX
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    const totalMoved = Math.abs(e.clientX - pointerDownXRef.current)
    if (!dragMovedRef.current && totalMoved > 6) {
      dragMovedRef.current = true
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId)
      }
    }
    if (dragMovedRef.current) {
      const delta = e.clientX - dragLastXRef.current
      offsetRef.current += delta
    }
    dragLastXRef.current = e.clientX
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    window.requestAnimationFrame(() => {
      dragMovedRef.current = false
    })
  }

  const renderSet = (
    setKey: string,
    ref?: React.RefObject<HTMLDivElement | null>
  ) => (
    <div
      ref={ref}
      key={setKey}
      className={
        compactStrip
          ? 'flex shrink-0 items-center'
          : 'flex shrink-0 items-center gap-6 pr-6 sm:gap-7 sm:pr-7'
      }
    >
      {repeatedBase.map((photo, index) => {
        const displayNum = String((index % items.length) + 1).padStart(2, '0')
        const catLabel =
          categories.find((c) => c.id === photo.category)?.shortLabel[lang] ?? ''

        if (compactStrip) {
          return (
            <button
              type="button"
              key={`${setKey}-${photo.id}-${index}`}
              onClick={() => {
                if (!dragMovedRef.current) onSelectPhoto(photo)
              }}
              aria-label={photo.title[lang]}
              className="group relative h-[155px] w-[180px] shrink-0 overflow-hidden bg-[#111111] sm:h-[195px] sm:w-[235px] cursor-pointer"
            >
              <SmartImage
                src={photo.thumbSrc ?? photo.src}
                blurDataUrl={photo.blurDataUrl}
                loading="eager"
                alt={photo.title[lang]}
                draggable={false}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
              />
              <div className="absolute inset-0 bg-black/0 transition-colors duration-300 group-hover:bg-black/30" />
            </button>
          )
        }

        return (
          <article
            key={`${setKey}-${photo.id}-${index}`}
            onClick={() => {
              if (!dragMovedRef.current) {
                onSelectPhoto(photo)
              }
            }}
            className={`group relative shrink-0 cursor-pointer overflow-hidden rounded-lg bg-[#F0F0F0] shadow-[0_12px_32px_-16px_rgba(17,17,17,0.22)] ring-1 ring-black/[0.05] select-none ${getCardSizeClasses(photo.aspect)}`}
          >
            <div
              className={`relative overflow-hidden ${getImageAspectClasses(photo.aspect)}`}
            >
              <SmartImage
                src={photo.thumbSrc ?? photo.src}
                blurDataUrl={photo.blurDataUrl}
                loading="eager"
                alt={photo.title[lang]}
                draggable={false}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              />

              {/* Subtle Mirror-Glass Hover Sheen */}
              <span
                aria-hidden="true"
                className="album-hover-glint pointer-events-none absolute inset-y-0 left-0 z-10 w-[48%]"
              />

              {/* Novo Signature Portfolio Hover Overlay */}
              <div className="absolute inset-0 flex flex-col justify-between bg-black/0 p-6 opacity-0 transition-all duration-400 group-hover:bg-black/55 group-hover:opacity-100">
                <div className="translate-y-2 transition-transform duration-400 group-hover:translate-y-0">
                  <div className="flex items-center gap-3">
                    <span className="h-[2px] w-7 bg-[#C48F56]" />
                    <span className="text-[28px] leading-none font-extralight text-white/45">
                      {displayNum}
                    </span>
                  </div>
                  <h3 className="mt-3 text-[19px] leading-snug font-bold text-white">
                    {photo.title[lang]}
                  </h3>
                  <p className="mt-1 text-[11px] font-medium tracking-[0.14em] text-[#C48F56] uppercase">
                    {catLabel}
                  </p>
                </div>

                <div className="translate-y-2 text-[12px] font-light text-white/80 transition-transform duration-400 group-hover:translate-y-0">
                  {photo.location[lang]} · {photo.lens}
                </div>
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )

  return (
    <div
      onMouseEnter={() => {
        hoveredRef.current = true
      }}
      onMouseLeave={() => {
        hoveredRef.current = false
        draggingRef.current = false
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing ${
        compactStrip ? 'py-0' : 'py-2'
      }`}
    >
      {!compactStrip && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-white to-transparent sm:w-16 lg:w-24"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-white to-transparent sm:w-16 lg:w-24"
          />
        </>
      )}

      <div ref={trackRef} className="flex w-max will-change-transform">
        {renderSet('a', firstSetRef)}
        {renderSet('b')}
        {renderSet('c')}
      </div>
    </div>
  )
}

export function AutonomousGallery({
  photos,
  lang,
  activeCategory,
  onCategoryChange,
  isMotionPlaying,
  onSelectPhoto,
}: AutonomousGalleryProps) {
  const { state } = usePortfolio()
  const [viewMode, setViewMode] = useState<'flow' | 'album' | 'grid'>('flow')
  const [albumShuffleSeed, setAlbumShuffleSeed] = useState(1)

  const visibleCategories = useMemo(
    () => state.categories.filter((c) => c.visible || c.id === 'all'),
    [state.categories]
  )

  const filteredPhotos = useMemo(() => {
    const allowedIds = new Set(visibleCategories.map((c) => c.id))
    const visiblePhotos = photos.filter(
      (p) => allowedIds.has(p.category) || activeCategory === p.category
    )
    if (activeCategory === 'all') return visiblePhotos
    return photos.filter((p) => p.category === activeCategory)
  }, [photos, activeCategory, visibleCategories])

  const { rowOne, rowTwo } = useMemo(() => {
    if (filteredPhotos.length <= 4) {
      return {
        rowOne: filteredPhotos,
        rowTwo: [...filteredPhotos].reverse(),
      }
    }
    const first: PhotoItem[] = []
    const second: PhotoItem[] = []
    filteredPhotos.forEach((photo, idx) => {
      if (idx % 2 === 0) first.push(photo)
      else second.push(photo)
    })
    return { rowOne: first, rowTwo: second }
  }, [filteredPhotos])

  const albumPages = useMemo(
    () =>
      buildRandomAlbumSpreads(
        filteredPhotos,
        'desktop',
        undefined,
        albumShuffleSeed
      ),
    [filteredPhotos, albumShuffleSeed]
  )

  return (
    <section id="tac-pham" className="relative bg-white pt-16 sm:pt-24">
      <div className="mx-auto max-w-[1360px] px-6 sm:px-10 lg:px-14">
        {/* Centered Editorial Album Heading */}
        <div className="text-center">
          <h2 className="text-[32px] font-bold tracking-[-0.015em] text-[#111111] sm:text-[40px] lg:text-[44px]">
            {UI_COPY.works.headingLead[lang]}{' '}
            <span className="text-[#C48F56]">
              {UI_COPY.works.headingAccent[lang]}
            </span>
          </h2>
          <div className="mx-auto mt-4 h-[2px] w-11 bg-[#C48F56]" />
        </div>

        {/* Category Filter Tabs + Dynamic Album View Switcher */}
        <div className="mt-10 mb-12 flex flex-col items-center justify-between gap-5 lg:flex-row">
          <div
            role="tablist"
            aria-label={UI_COPY.works.filterLabel[lang]}
            className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3"
          >
            {visibleCategories.map((category) => {
              const isActive = activeCategory === category.id
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onCategoryChange(category.id)}
                  className={`relative pb-2 text-[12px] font-semibold tracking-[0.14em] uppercase transition-colors duration-300 cursor-pointer ${
                    isActive
                      ? 'text-[#111111]'
                      : 'text-[#777777] hover:text-[#111111]'
                  }`}
                >
                  {category.shortLabel[lang]}
                  {isActive && (
                    <motion.span
                      layoutId="worksActiveUnderline"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C48F56]"
                    />
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {viewMode === 'album' && filteredPhotos.length > 1 && (
              <button
                type="button"
                onClick={() => setAlbumShuffleSeed((s) => s + 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD8CC] bg-[#FAF8F4] px-3.5 py-2 text-[11px] font-semibold tracking-[0.06em] text-[#8F602B] uppercase transition-colors hover:border-[#C48F56] hover:bg-[#C48F56] hover:text-white cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" strokeWidth={2} />
                {UI_COPY.works.shufflePages[lang]}
              </button>
            )}

            <div className="inline-flex rounded-full border border-[#E5E5E5] bg-[#F7F7F7] p-1">
              <button
                type="button"
                onClick={() => setViewMode('flow')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-medium tracking-[0.06em] uppercase transition-all cursor-pointer ${
                  viewMode === 'flow'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                <Rows3 className="h-3.5 w-3.5" strokeWidth={1.8} />
                {UI_COPY.works.autoFlow[lang]}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('album')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-medium tracking-[0.06em] uppercase transition-all cursor-pointer ${
                  viewMode === 'album'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.8} />
                {UI_COPY.works.albumSpreads[lang]}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-medium tracking-[0.06em] uppercase transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.8} />
                {UI_COPY.works.gridView[lang]}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Works Area */}
      {filteredPhotos.length === 0 ? (
        <div className="mx-auto max-w-[1360px] px-6 pb-20 text-center sm:px-10 sm:pb-24 lg:px-14">
          <div className="border border-dashed border-[#E2E2DC] bg-[#FAFAFA] px-6 py-16">
            <p className="text-[14px] font-light text-[#666666]">
              {lang === 'vi'
                ? 'Chưa có tác phẩm nào được đăng tải trong mục này.'
                : 'No works have been published in this category yet.'}
            </p>
          </div>
        </div>
      ) : viewMode === 'flow' ? (
        <div className="space-y-5 pb-20 sm:space-y-7 sm:pb-24">
          <KineticTrack
            key={`track-1-${activeCategory}`}
            items={rowOne}
            categories={state.categories}
            lang={lang}
            direction="left"
            baseSpeedPxPerSec={34}
            isMotionPlaying={isMotionPlaying}
            onSelectPhoto={(photo) => onSelectPhoto(photo, false)}
          />
          <KineticTrack
            key={`track-2-${activeCategory}`}
            items={rowTwo}
            categories={state.categories}
            lang={lang}
            direction="right"
            baseSpeedPxPerSec={26}
            isMotionPlaying={isMotionPlaying}
            onSelectPhoto={(photo) => onSelectPhoto(photo, false)}
          />
        </div>
      ) : viewMode === 'album' ? (
        <div className="mx-auto max-w-[1360px] space-y-10 px-5 pb-20 sm:space-y-14 sm:px-10 sm:pb-24 lg:px-14">
          {albumPages.map((spread, pageIdx) => {
            const pageNum = String(pageIdx + 1).padStart(2, '0')
            const layoutLabel = `${spread.photos.length} ${
              spread.orientation === 'landscape'
                ? UI_COPY.hero.landscapeFrame[lang]
                : UI_COPY.hero.portraitFrame[lang]
            }`
            const gridColsClass =
              spread.layout === 'portrait-trio'
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : spread.layout === 'portrait-duo' ||
                    spread.layout === 'landscape-duo'
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 max-w-4xl mx-auto'

            return (
              <motion.div
                key={spread.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="relative overflow-hidden rounded-2xl border border-[#EAE6DF] bg-gradient-to-b from-[#FAF9F6] via-[#F7F5F0] to-[#F1EEE7] p-5 shadow-[0_18px_48px_-28px_rgba(17,17,17,0.18)] sm:p-8 lg:p-10"
              >
                {/* Album Sheet Header */}
                <div className="mb-6 flex items-center justify-between gap-4 border-b border-[#E7E2D8] pb-3.5">
                  <div className="flex items-center gap-3">
                    <span className="h-[1.5px] w-6 bg-[#C48F56]" />
                    <span className="text-[11px] font-semibold tracking-[0.2em] text-[#8F602B] uppercase tabular-nums">
                      {UI_COPY.hero.spreadLabel[lang]} {pageNum}
                    </span>
                  </div>
                  <span className="rounded-full border border-[#E4DDD0] bg-white/80 px-3 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-[#6A645B] uppercase">
                    {layoutLabel}
                  </span>
                </div>

                {/* Orientation-Aware Album Photos */}
                <div className={`grid items-end gap-6 lg:gap-8 ${gridColsClass}`}>
                  {spread.photos.map((photo, slotIdx) => {
                    const catLabel =
                      state.categories.find((c) => c.id === photo.category)
                        ?.shortLabel[lang] ?? ''
                    return (
                      <article
                        key={photo.id}
                        onClick={() => onSelectPhoto(photo, false)}
                        className={`group flex cursor-pointer flex-col items-center ${
                          spread.layout === 'portrait-trio' && slotIdx === 1
                            ? 'lg:-translate-y-2'
                            : ''
                        }`}
                      >
                        <div className="relative w-full overflow-hidden rounded-xl bg-[#EAE8E3] shadow-[0_18px_40px_-16px_rgba(17,17,17,0.28)] ring-1 ring-white/80 transition-all duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_24px_50px_-14px_rgba(17,17,17,0.34)]">
                          <div
                            style={
                              photo.imageMeta?.width && photo.imageMeta?.height
                                ? {
                                    aspectRatio: `${photo.imageMeta.width} / ${photo.imageMeta.height}`,
                                  }
                                : undefined
                            }
                            className={`relative overflow-hidden ${
                              photo.imageMeta?.width && photo.imageMeta?.height
                                ? ''
                                : getImageAspectClasses(photo.aspect)
                            }`}
                          >
                            <SmartImage
                              src={photo.thumbSrc ?? photo.src}
                              blurDataUrl={photo.blurDataUrl}
                              loading={pageIdx < 2 ? 'eager' : 'lazy'}
                              alt={photo.title[lang]}
                              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                            />

                            {/* Diagonal Mirror-Glass Hover Sheen */}
                            <span
                              aria-hidden="true"
                              className="album-hover-glint pointer-events-none absolute inset-y-0 left-0 z-10 w-[50%]"
                            />

                            <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/62 via-black/15 to-transparent p-5 opacity-0 transition-opacity duration-400 group-hover:opacity-100">
                              <p className="text-[10px] font-semibold tracking-[0.16em] text-[#E6BC82] uppercase">
                                {catLabel}
                              </p>
                              <h3 className="mt-1 text-[17px] font-bold text-white">
                                {photo.title[lang]}
                              </h3>
                              <p className="mt-0.5 text-[11.5px] font-light text-white/80">
                                {[photo.location[lang], photo.lens]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Subtle Mirror Reflection Strip Under Album Print */}
                        <div
                          aria-hidden="true"
                          className="album-mirror-reflection-mask pointer-events-none relative mt-[2px] h-7 w-full overflow-hidden rounded-t-md opacity-60 transition-opacity duration-400 group-hover:opacity-80 sm:h-9"
                        >
                          <SmartImage
                            src={photo.thumbSrc ?? photo.src}
                            blurDataUrl={photo.blurDataUrl}
                            loading="lazy"
                            alt=""
                            className="absolute inset-0 h-full w-full -scale-y-100 object-cover object-bottom blur-[1.2px] saturate-90"
                          />
                        </div>

                        <div className="mt-2.5 flex w-full items-baseline justify-between gap-3 px-1">
                          <h3 className="truncate text-[14px] font-semibold text-[#111111] transition-colors group-hover:text-[#A97741]">
                            {photo.title[lang]}
                          </h3>
                          <span className="shrink-0 text-[11px] font-normal text-[#7E786E]">
                            {photo.year}
                          </span>
                        </div>
                      </article>
                    )
                  })}
                </div>
              </motion.div>
            )
          })}
        </div>
      ) : (
        <div className="mx-auto max-w-[1400px] px-6 pb-20 sm:px-10 sm:pb-24 lg:px-14">
          <div className="columns-1 gap-6 space-y-6 sm:columns-2 lg:columns-3 xl:columns-4">
            {filteredPhotos.map((photo, index) => {
              const displayNum = String(index + 1).padStart(2, '0')
              const catLabel =
                state.categories.find((c) => c.id === photo.category)?.shortLabel[
                  lang
                ] ?? ''

              return (
                <article
                  key={photo.id}
                  onClick={() => onSelectPhoto(photo, false)}
                  style={
                    photo.imageMeta?.width && photo.imageMeta?.height
                      ? {
                          aspectRatio: `${photo.imageMeta.width} / ${photo.imageMeta.height}`,
                        }
                      : undefined
                  }
                  className={`group relative break-inside-avoid cursor-pointer overflow-hidden rounded-lg bg-[#EAE8E3] shadow-[0_10px_28px_-14px_rgba(17,17,17,0.18)] ${
                    photo.imageMeta?.width && photo.imageMeta?.height
                      ? ''
                      : getImageAspectClasses(photo.aspect)
                  }`}
                >
                  <SmartImage
                    src={photo.thumbSrc ?? photo.src}
                    blurDataUrl={photo.blurDataUrl}
                    loading={index < 8 ? 'eager' : 'lazy'}
                    alt={photo.title[lang]}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                  />
                  {/* Subtle Mirror-Glass Hover Sheen */}
                  <span
                    aria-hidden="true"
                    className="album-hover-glint pointer-events-none absolute inset-y-0 left-0 z-10 w-[50%]"
                  />
                  <div className="absolute inset-0 flex flex-col justify-between bg-black/0 p-5 opacity-0 transition-all duration-400 group-hover:bg-black/58 group-hover:opacity-100">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="h-[2px] w-6 bg-[#C48F56]" />
                        <span className="text-[24px] leading-none font-extralight text-white/45">
                          {displayNum}
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-[17px] font-bold text-white">
                        {photo.title[lang]}
                      </h3>
                      <p className="mt-1 text-[10.5px] font-medium tracking-[0.14em] text-[#C48F56] uppercase">
                        {catLabel}
                      </p>
                    </div>
                    <p className="text-[11.5px] font-light text-white/80">
                      {photo.location[lang]}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      )}

      {/* Gapless Autonomous Bottom Strip with Centered Gold CTA */}
      {photos.length > 0 && (
        <div className="relative w-full overflow-hidden border-t border-[#EFEFEF]">
          <KineticTrack
            key="bottom-strip"
            items={photos}
            categories={state.categories}
            lang={lang}
            direction="left"
            baseSpeedPxPerSec={22}
            isMotionPlaying={isMotionPlaying}
            onSelectPhoto={(photo) => onSelectPhoto(photo, false)}
            compactStrip
          />

          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                const target = filteredPhotos[0] ?? photos[0]
                if (target) onSelectPhoto(target, true)
              }}
              className="pointer-events-auto inline-flex items-center gap-2.5 bg-[#C48F56] px-7 py-3.5 text-[11.5px] font-semibold tracking-[0.18em] text-white uppercase shadow-[0_10px_28px_rgba(0,0,0,0.22)] transition-all duration-300 hover:bg-[#111111] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {UI_COPY.works.fullscreenCta[lang]}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
