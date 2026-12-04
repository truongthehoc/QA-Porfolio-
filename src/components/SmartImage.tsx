import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ImgHTMLAttributes,
} from 'react'
import { isIdbUrl, resolveMediaUrl } from '../services/mediaStorage'

const MAX_CACHE_ENTRIES = 500
const loadedImageUrls = new Set<string>()
const inflightPreloads = new Map<string, Promise<void>>()

export function isImageLoaded(src: string | undefined): boolean {
  return Boolean(src && loadedImageUrls.has(src))
}

export function markImageLoaded(src: string | undefined): void {
  if (!src || src.startsWith('data:')) return
  if (loadedImageUrls.size >= MAX_CACHE_ENTRIES) {
    const first = loadedImageUrls.values().next().value
    if (first) loadedImageUrls.delete(first)
  }
  loadedImageUrls.add(src)
}

export function preloadImage(src: string | undefined): Promise<void> {
  if (typeof window === 'undefined' || !src) return Promise.resolve()
  const trimmed = src.trim()
  if (!trimmed || trimmed.startsWith('data:') || isIdbUrl(trimmed)) {
    return Promise.resolve()
  }
  if (loadedImageUrls.has(trimmed)) return Promise.resolve()

  const existing = inflightPreloads.get(trimmed)
  if (existing) return existing

  const promise = new Promise<void>((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    const finish = (ok: boolean) => {
      inflightPreloads.delete(trimmed)
      if (ok) markImageLoaded(trimmed)
      resolve()
    }
    img.onload = () => {
      if (typeof img.decode === 'function') {
        void img
          .decode()
          .catch(() => {})
          .finally(() => finish(true))
      } else {
        finish(true)
      }
    }
    img.onerror = () => finish(false)
    img.src = trimmed
    if (img.complete && img.naturalWidth > 0) {
      finish(true)
    }
  })

  inflightPreloads.set(trimmed, promise)
  return promise
}

export function preloadImages(urls: (string | undefined)[]): void {
  const seen = new Set<string>()
  for (const url of urls) {
    if (!url || seen.has(url)) continue
    seen.add(url)
    void preloadImage(url)
  }
}

export function useResolvedMediaUrl(src: string | undefined): string {
  const [resolved, setResolved] = useState<string>(() =>
    src && !isIdbUrl(src) ? src : ''
  )

  useEffect(() => {
    if (!src) {
      setResolved('')
      return
    }
    if (!isIdbUrl(src)) {
      setResolved(src)
      return
    }

    let cancelled = false
    void resolveMediaUrl(src).then((url) => {
      if (!cancelled) setResolved(url)
    })
    return () => {
      cancelled = true
    }
  }, [src])

  return resolved
}

interface SmartImageProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string
  blurDataUrl?: string
  placeholderSrc?: string
  priority?: boolean
}

export function SmartImage({
  src,
  blurDataUrl,
  placeholderSrc,
  priority = false,
  className = '',
  style,
  onLoad,
  onError,
  ...rest
}: SmartImageProps) {
  const resolvedSrc = useResolvedMediaUrl(src)
  const resolvedPlaceholder = useResolvedMediaUrl(placeholderSrc)
  const imgRef = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState<boolean>(() =>
    isImageLoaded(resolvedSrc)
  )

  useLayoutEffect(() => {
    if (!resolvedSrc) {
      setLoaded(false)
      return
    }
    if (isImageLoaded(resolvedSrc)) {
      setLoaded(true)
      return
    }
    const el = imgRef.current
    if (el && el.complete && el.naturalWidth > 0) {
      markImageLoaded(resolvedSrc)
      setLoaded(true)
      return
    }
    setLoaded(false)
  }, [resolvedSrc])

  const backdropUrl =
    !loaded
      ? resolvedPlaceholder && resolvedPlaceholder !== resolvedSrc
        ? resolvedPlaceholder
        : blurDataUrl
      : undefined

  const mergedStyle = backdropUrl
    ? {
        backgroundColor: '#E9E7E2',
        backgroundImage: `url("${backdropUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        ...style,
      }
    : style

  if (!resolvedSrc) {
    return (
      <div
        aria-hidden="true"
        className={`${backdropUrl ? '' : 'smart-img-loading'} ${className}`}
        style={mergedStyle}
      />
    )
  }

  return (
    <img
      ref={imgRef}
      src={resolvedSrc}
      loading={priority ? 'eager' : rest.loading ?? 'lazy'}
      decoding={priority ? 'sync' : loaded ? 'auto' : 'async'}
      fetchPriority={priority ? 'high' : rest.fetchPriority}
      onLoad={(e) => {
        markImageLoaded(resolvedSrc)
        setLoaded(true)
        onLoad?.(e)
      }}
      onError={(e) => {
        setLoaded(true)
        onError?.(e)
      }}
      style={mergedStyle}
      className={`${className} ${!loaded && !backdropUrl ? 'smart-img-loading' : ''}`}
      {...rest}
    />
  )
}
