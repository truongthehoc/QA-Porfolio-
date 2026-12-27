import type { PhotoItem } from '../data/portfolio'

export type AlbumViewport = 'desktop' | 'tablet' | 'mobile'

export type AlbumSpreadLayout =
  | 'portrait-trio'
  | 'portrait-duo'
  | 'portrait-solo'
  | 'landscape-duo'
  | 'landscape-solo'

export interface AlbumSpread {
  id: string
  layout: AlbumSpreadLayout
  orientation: 'portrait' | 'landscape'
  photos: PhotoItem[]
}

/**
 * Determines visual orientation from true image dimensions when available,
 * falling back to the stored CMS aspect field.
 */
export function getPhotoOrientation(
  photo: PhotoItem
): 'portrait' | 'landscape' | 'square' {
  const width = photo.imageMeta?.width
  const height = photo.imageMeta?.height
  if (width && height && width > 0 && height > 0) {
    const ratio = width / height
    if (ratio >= 1.12) return 'landscape'
    if (ratio <= 0.9) return 'portrait'
    return 'square'
  }
  return photo.aspect ?? 'portrait'
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Picks 2 or 3 photos for a desktop portrait spread without stranding a lone
 * trailing photo whenever avoidable.
 */
function pickPortraitGroupSize(remaining: number, preferTrioNext: boolean): number {
  if (remaining <= 2) return remaining
  if (remaining === 3) return 3
  if (remaining === 4) return 2
  if (remaining === 5) return Math.random() < 0.5 ? 3 : 2
  // remaining >= 6: mix 3-photo triptychs & 2-photo diptychs naturally
  const wantTrio = preferTrioNext ? Math.random() < 0.7 : Math.random() < 0.35
  const candidate = wantTrio ? 3 : 2
  if (remaining - candidate === 1) {
    return candidate === 3 ? 2 : 3
  }
  return candidate
}

/**
 * Picks 1 or 2 photos for a desktop landscape spread for natural pacing between
 * commanding panoramas and editorial side-by-side duos.
 */
function pickLandscapeGroupSize(remaining: number, preferDuoNext: boolean): number {
  if (remaining <= 1) return remaining
  const wantDuo = preferDuoNext ? Math.random() < 0.68 : Math.random() < 0.36
  return wantDuo ? 2 : 1
}

function interleaveSpreads(
  groupA: AlbumSpread[],
  groupB: AlbumSpread[]
): AlbumSpread[] {
  if (groupA.length === 0) return groupB
  if (groupB.length === 0) return groupA

  const startWithA = Math.random() < 0.55
  const primary = startWithA ? [...groupA] : [...groupB]
  const secondary = startWithA ? [...groupB] : [...groupA]

  const result: AlbumSpread[] = []
  let i = 0
  let j = 0
  while (i < primary.length || j < secondary.length) {
    if (i < primary.length) {
      result.push(primary[i++])
    }
    if (j < secondary.length) {
      result.push(secondary[j++])
    }
  }
  return result
}

/**
 * Composes randomized, orientation-aware dynamic album spreads from the
 * full portfolio works list:
 * - PC (desktop): 2–3 portraits per spread, 1–2 landscapes per spread
 * - Tablet: 2 portraits per spread, 1 landscape per spread
 * - Mobile: 2 landscapes per spread (stacked vertically), 1 portrait per spread
 */
export function buildRandomAlbumSpreads(
  photos: PhotoItem[],
  viewport: AlbumViewport,
  avoidFirstPhotoId?: string,
  cycleSeed = 0
): AlbumSpread[] {
  if (photos.length === 0) return []

  if (viewport === 'mobile') {
    const portraitPool: PhotoItem[] = []
    const landscapePool: PhotoItem[] = []

    for (const photo of shuffleArray(photos)) {
      if (getPhotoOrientation(photo) === 'landscape') {
        landscapePool.push(photo)
      } else {
        portraitPool.push(photo)
      }
    }

    const portraitSpreads: AlbumSpread[] = portraitPool.map((photo, idx) => ({
      id: `spread-${cycleSeed}-mp-${idx}-${photo.id}`,
      layout: 'portrait-solo',
      orientation: 'portrait',
      photos: [photo],
    }))

    const landscapeSpreads: AlbumSpread[] = []
    for (let i = 0; i < landscapePool.length; i += 2) {
      const slice = landscapePool.slice(i, i + 2)
      landscapeSpreads.push({
        id: `spread-${cycleSeed}-ml-${landscapeSpreads.length}-${slice.map((s) => s.id).join('_')}`,
        layout: slice.length >= 2 ? 'landscape-duo' : 'landscape-solo',
        orientation: 'landscape',
        photos: slice,
      })
    }

    const combined = interleaveSpreads(
      shuffleArray(portraitSpreads),
      shuffleArray(landscapeSpreads)
    )

    if (
      avoidFirstPhotoId &&
      combined.length > 1 &&
      combined[0].photos.some((p) => p.id === avoidFirstPhotoId)
    ) {
      const altIdx = combined.findIndex(
        (s, i) => i > 0 && !s.photos.some((p) => p.id === avoidFirstPhotoId)
      )
      const swapIdx = altIdx > 0 ? altIdx : 1
      ;[combined[0], combined[swapIdx]] = [combined[swapIdx], combined[0]]
    }

    return combined
  }

  const portraitPool: PhotoItem[] = []
  const landscapePool: PhotoItem[] = []

  for (const photo of shuffleArray(photos)) {
    const orient = getPhotoOrientation(photo)
    if (orient === 'landscape') {
      landscapePool.push(photo)
    } else {
      // Portrait & square photos harmonize cleanly in multi-frame vertical spreads
      portraitPool.push(photo)
    }
  }

  const portraitSpreads: AlbumSpread[] = []
  let pCursor = 0
  let preferTrio: boolean = true
  while (pCursor < portraitPool.length) {
    const remaining = portraitPool.length - pCursor
    const take: number =
      viewport === 'desktop'
        ? pickPortraitGroupSize(remaining, preferTrio)
        : Math.min(2, remaining)
    const slice = portraitPool.slice(pCursor, pCursor + take)
    pCursor += take
    preferTrio = take !== 3

    const layout: AlbumSpreadLayout =
      slice.length >= 3
        ? 'portrait-trio'
        : slice.length === 2
          ? 'portrait-duo'
          : 'portrait-solo'

    portraitSpreads.push({
      id: `spread-${cycleSeed}-p-${portraitSpreads.length}-${slice.map((s) => s.id).join('_')}`,
      layout,
      orientation: 'portrait',
      photos: slice,
    })
  }

  const landscapeSpreads: AlbumSpread[] = []
  let lCursor = 0
  let preferDuo: boolean = Math.random() < 0.55
  while (lCursor < landscapePool.length) {
    const remaining = landscapePool.length - lCursor
    const take: number =
      viewport === 'desktop'
        ? pickLandscapeGroupSize(remaining, preferDuo)
        : 1
    const slice = landscapePool.slice(lCursor, lCursor + take)
    lCursor += take
    preferDuo = take !== 2

    landscapeSpreads.push({
      id: `spread-${cycleSeed}-l-${landscapeSpreads.length}-${slice.map((s) => s.id).join('_')}`,
      layout: slice.length >= 2 ? 'landscape-duo' : 'landscape-solo',
      orientation: 'landscape',
      photos: slice,
    })
  }

  const combined = interleaveSpreads(
    shuffleArray(portraitSpreads),
    shuffleArray(landscapeSpreads)
  )

  // Avoid immediately repeating the previous lead photo when cycling or shuffling
  if (
    avoidFirstPhotoId &&
    combined.length > 1 &&
    combined[0].photos.some((p) => p.id === avoidFirstPhotoId)
  ) {
    const altIdx = combined.findIndex(
      (s, i) => i > 0 && !s.photos.some((p) => p.id === avoidFirstPhotoId)
    )
    const swapIdx = altIdx > 0 ? altIdx : 1
    ;[combined[0], combined[swapIdx]] = [combined[swapIdx], combined[0]]
  }

  return combined
}
