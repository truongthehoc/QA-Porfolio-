import type { PortfolioState } from '../src/types/cms'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function serializeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function inferFaviconMime(url: string): string | null {
  const clean = url.split('?')[0].split('#')[0].toLowerCase()
  if (clean.endsWith('.svg')) return 'image/svg+xml'
  if (clean.endsWith('.ico')) return 'image/x-icon'
  if (clean.endsWith('.png')) return 'image/png'
  if (clean.endsWith('.webp')) return 'image/webp'
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg'
  return null
}

function isPreloadableUrl(url: string | undefined): url is string {
  if (!url) return false
  const trimmed = url.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('idb://') || trimmed.startsWith('data:')) return false
  return true
}

export function parseLangCookie(
  cookieHeader?: string
): 'vi' | 'en' | undefined {
  if (!cookieHeader) return undefined
  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split('=')
    if (rawKey === 'qa-portfolio-lang') {
      const val = decodeURIComponent(rest.join('=')).trim()
      if (val === 'vi' || val === 'en') return val
    }
  }
  return undefined
}

export function injectPortfolioHtml(
  rawHtml: string,
  state: PortfolioState,
  requestPath = '/',
  preferredLang?: 'vi' | 'en'
): string {
  const isAdmin =
    requestPath === '/admin' || requestPath.startsWith('/admin/')
  const lang: 'vi' | 'en' =
    preferredLang === 'vi' || preferredLang === 'en'
      ? preferredLang
      : state.settings?.defaultLanguage === 'en'
        ? 'en'
        : 'vi'

  const brandName = (state.brand?.name || '').trim()
  const title = isAdmin
    ? brandName
      ? `${brandName} — Studio Admin CMS`
      : 'Studio Admin CMS'
    : (state.brand?.pageTitle?.[lang] || '').trim() ||
      brandName ||
      'Photography Portfolio'

  const description = (state.brand?.tagline?.[lang] || '').trim()
  const faviconSrc = (state.brand?.faviconSrc || '').trim()

  const headLines: string[] = []

  if (faviconSrc) {
    const mime = inferFaviconMime(faviconSrc)
    const escapedHref = escapeHtml(faviconSrc)
    const typeAttr = mime ? ` type="${mime}"` : ''
    headLines.push(
      `    <link rel="icon" data-cms-favicon="true"${typeAttr} href="${escapedHref}" />`
    )
    headLines.push(
      `    <link rel="shortcut icon" data-cms-favicon="true"${typeAttr} href="${escapedHref}" />`
    )
    headLines.push(
      `    <link rel="apple-touch-icon" data-cms-favicon="true" href="${escapedHref}" />`
    )
  }

  if (!isAdmin && Array.isArray(state.photos) && state.photos.length > 0) {
    const heroPhotos = state.photos.filter((p) => p.featuredInHero)
    const firstHero = heroPhotos[0] ?? state.photos[0]
    const preloaded = new Set<string>()

    if (isPreloadableUrl(firstHero?.src)) {
      preloaded.add(firstHero.src)
      headLines.push(
        `    <link rel="preload" as="image" href="${escapeHtml(firstHero.src)}" fetchpriority="high" />`
      )
    }

    const secondHero = heroPhotos[1] ?? state.photos[1]
    if (isPreloadableUrl(secondHero?.src) && !preloaded.has(secondHero.src)) {
      preloaded.add(secondHero.src)
      headLines.push(
        `    <link rel="preload" as="image" href="${escapeHtml(secondHero.src)}" />`
      )
    }

    const portraitSrc = state.about?.portraitSrc
    if (isPreloadableUrl(portraitSrc) && !preloaded.has(portraitSrc)) {
      preloaded.add(portraitSrc)
      headLines.push(
        `    <link rel="preload" as="image" href="${escapeHtml(portraitSrc)}" />`
      )
    }
  }

  // Inline public-only bootstrap state so the first render is immediate (no blank spinner waterfall)
  const publicBootstrapState: PortfolioState = {
    ...state,
    users: [],
    activityLogs: [],
  }
  const serialized = serializeInlineJson(publicBootstrapState)
  if (serialized.length <= 512 * 1024) {
    headLines.push(
      `    <script id="cms-bootstrap">window.__INITIAL_PORTFOLIO__=${serialized};</script>`
    )
  }

  let html = rawHtml
  html = html.replace(/<html\s+lang="[^"]*"/i, `<html lang="${lang}"`)
  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(title)}</title>`
  )
  if (description) {
    html = html.replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`
    )
  }

  const injectedBlock = headLines.join('\n')
  if (injectedBlock) {
    if (html.includes('<!-- CMS_HEAD_INJECT -->')) {
      html = html.replace('<!-- CMS_HEAD_INJECT -->', injectedBlock)
    } else {
      html = html.replace('</head>', `${injectedBlock}\n  </head>`)
    }
  }

  return html
}
