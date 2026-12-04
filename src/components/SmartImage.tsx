import { useEffect, useState, type ImgHTMLAttributes } from 'react'
import { isIdbUrl, resolveMediaUrl } from '../services/mediaStorage'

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
  priority?: boolean
}

export function SmartImage({
  src,
  blurDataUrl,
  priority = false,
  className = '',
  style,
  onLoad,
  ...rest
}: SmartImageProps) {
  const resolvedSrc = useResolvedMediaUrl(src)
  const [loaded, setLoaded] = useState(() => !blurDataUrl)

  useEffect(() => {
    if (blurDataUrl) setLoaded(false)
  }, [resolvedSrc, blurDataUrl])

  const mergedStyle = blurDataUrl
    ? {
        backgroundImage: `url(${blurDataUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        ...style,
      }
    : style

  if (!resolvedSrc) {
    return (
      <div
        aria-hidden="true"
        className={`bg-[#EFEFEB] ${className}`}
        style={mergedStyle}
      />
    )
  }

  return (
    <img
      src={resolvedSrc}
      loading={priority ? 'eager' : rest.loading ?? 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
      onLoad={(e) => {
        setLoaded(true)
        onLoad?.(e)
      }}
      style={mergedStyle}
      className={`${className} ${
        blurDataUrl
          ? `transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`
          : ''
      }`}
      {...rest}
    />
  )
}
