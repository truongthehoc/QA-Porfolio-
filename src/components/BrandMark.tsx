import { useState, useEffect } from 'react'
import type { BrandConfig } from '../types/cms'

interface BrandMarkProps {
  brand: BrandConfig
  size?: 'nav' | 'footer'
}

/**
 * Strips the leading monogram/prefix (e.g. "QA" from "QA Stories") so the
 * borderless brand logo stands in place of the prefix while keeping "Stories".
 */
function getWordmarkSuffix(brand: BrandConfig): string {
  const fullName = brand.name.trim()
  if (!fullName) return ''

  const monogram = brand.monogram.trim()
  if (monogram) {
    const escaped = monogram.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const stripped = fullName
      .replace(new RegExp(`^${escaped}(?:\\s+|[-–—•·]+)?`, 'i'), '')
      .trim()
    if (stripped) return stripped
  }

  const firstSpace = fullName.indexOf(' ')
  if (firstSpace > 0) {
    return fullName.slice(firstSpace + 1).trim()
  }

  return fullName
}

export function BrandMark({ brand, size = 'nav' }: BrandMarkProps) {
  const logoSrc = (brand.faviconSrc || '').trim()
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [logoSrc])

  const showLogo = Boolean(logoSrc) && !imgFailed
  const suffix = showLogo ? getWordmarkSuffix(brand) : brand.name

  const logoClass =
    size === 'footer'
      ? 'h-12 w-auto max-w-[72px] shrink-0 border-0 bg-transparent object-contain shadow-none outline-none sm:h-14 sm:max-w-[84px]'
      : 'h-11 w-auto max-w-[64px] shrink-0 border-0 bg-transparent object-contain shadow-none outline-none sm:h-12 sm:max-w-[72px]'

  const textClass =
    size === 'footer'
      ? 'font-script translate-y-[1px] pr-0.5 text-[40px] leading-none font-semibold tracking-[0.01em] text-[#B56B27] normal-case sm:text-[44px]'
      : 'font-script max-w-[210px] translate-y-[1px] truncate pr-0.5 text-[30px] leading-none font-semibold tracking-[0.01em] text-[#B56B27] normal-case transition-colors duration-300 sm:max-w-[340px] sm:text-[34px] lg:max-w-none'

  return (
    <>
      {showLogo && (
        <img
          src={logoSrc}
          alt={brand.monogram || brand.name}
          onError={() => setImgFailed(true)}
          className={logoClass}
        />
      )}
      <span className={textClass}>{suffix}</span>
      <span className="h-1.5 w-1.5 shrink-0 translate-y-[3px] rounded-full bg-[#C48F56]" />
    </>
  )
}
