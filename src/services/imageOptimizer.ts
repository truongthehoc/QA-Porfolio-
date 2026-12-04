import type { PhotoAspect } from '../data/portfolio'
import { apiClient, getAuthToken } from './apiClient'
import { saveMediaBlob } from './mediaStorage'

export type ImageQualityPreset = 'balanced' | 'exhibition' | 'fast'

export interface OptimizationProfile {
  label: string
  description: string
  maxDisplayEdge: number
  displayQuality: number
  maxThumbEdge: number
  thumbQuality: number
}

export const OPTIMIZATION_PROFILES: Record<
  ImageQualityPreset,
  OptimizationProfile
> = {
  balanced: {
    label: 'Sắc nét tối ưu (Khuyên dùng)',
    description: 'WebP 2048px (88%) cho Banner/Lightbox + Thumbnail 720px siêu mượt.',
    maxDisplayEdge: 2048,
    displayQuality: 0.88,
    maxThumbEdge: 720,
    thumbQuality: 0.82,
  },
  exhibition: {
    label: 'Siêu nét triển lãm (4K/Retina)',
    description: 'WebP 2560px (92%) giữ tối đa chi tiết ảnh + Thumbnail 840px.',
    maxDisplayEdge: 2560,
    displayQuality: 0.92,
    maxThumbEdge: 840,
    thumbQuality: 0.85,
  },
  fast: {
    label: 'Tải cực nhanh (Tiết kiệm băng thông)',
    description: 'WebP 1600px (82%) dung lượng siêu nhẹ + Thumbnail 600px.',
    maxDisplayEdge: 1600,
    displayQuality: 0.82,
    maxThumbEdge: 600,
    thumbQuality: 0.78,
  },
}

export interface OptimizedImageMeta {
  originalBytes: number
  optimizedBytes: number
  thumbBytes: number
  width: number
  height: number
  format: 'webp' | 'jpeg'
  savingsPercent: number
}

export interface OptimizedImageResult {
  src: string // idb:// full display variant
  thumbSrc: string // idb:// fast gallery thumbnail variant
  blurDataUrl: string // tiny 24px LQIP placeholder
  aspect: PhotoAspect
  meta: OptimizedImageMeta
}

let cachedWebpSupport: boolean | null = null

function supportsWebpEncode(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    cachedWebpSupport =
      canvas.toDataURL('image/webp').startsWith('data:image/webp')
  } catch {
    cachedWebpSupport = false
  }
  return cachedWebpSupport
}

/**
 * Multi-step progressive downsampling preserves crisp photographic detail
 * (hair, linen fabric, architecture) when shrinking 24MP–61MP camera files,
 * avoiding the aliasing/softness of single-pass canvas scaling.
 */
function resizeStepDown(
  source: HTMLImageElement | ImageBitmap,
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  let curW = srcW
  let curH = srcH

  // Initial draw
  let currentCanvas = document.createElement('canvas')
  if (curW > targetW * 2 || curH > targetH * 2) {
    // Progressive halving until within 2x of target dimensions
    let nextW = Math.max(Math.round(curW * 0.5), targetW)
    let nextH = Math.max(Math.round(curH * 0.5), targetH)
    currentCanvas.width = nextW
    currentCanvas.height = nextH
    const ctx = currentCanvas.getContext('2d')!
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, nextW, nextH)
    curW = nextW
    curH = nextH

    while (curW > targetW * 2 || curH > targetH * 2) {
      nextW = Math.max(Math.round(curW * 0.5), targetW)
      nextH = Math.max(Math.round(curH * 0.5), targetH)
      const stepCanvas = document.createElement('canvas')
      stepCanvas.width = nextW
      stepCanvas.height = nextH
      const stepCtx = stepCanvas.getContext('2d')!
      stepCtx.imageSmoothingEnabled = true
      stepCtx.imageSmoothingQuality = 'high'
      stepCtx.drawImage(currentCanvas, 0, 0, nextW, nextH)
      currentCanvas = stepCanvas
      curW = nextW
      curH = nextH
    }
  } else {
    currentCanvas.width = targetW
    currentCanvas.height = targetH
    const ctx = currentCanvas.getContext('2d')!
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, targetW, targetH)
    return currentCanvas
  }

  // Final precise step to target dimensions
  const finalCanvas = document.createElement('canvas')
  finalCanvas.width = targetW
  finalCanvas.height = targetH
  const finalCtx = finalCanvas.getContext('2d')!
  finalCtx.imageSmoothingEnabled = true
  finalCtx.imageSmoothingQuality = 'high'
  finalCtx.drawImage(currentCanvas, 0, 0, targetW, targetH)
  return finalCanvas
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Không thể nén ảnh sang định dạng đầu ra.'))
      },
      mimeType,
      quality
    )
  })
}

function computeTargetDimensions(
  srcW: number,
  srcH: number,
  maxEdge: number
): { width: number; height: number } {
  if (srcW <= maxEdge && srcH <= maxEdge) {
    return { width: srcW, height: srcH }
  }
  const scale = Math.min(maxEdge / srcW, maxEdge / srcH)
  return {
    width: Math.max(1, Math.round(srcW * scale)),
    height: Math.max(1, Math.round(srcH * scale)),
  }
}

async function decodeImageSource(file: File): Promise<{
  source: HTMLImageElement | ImageBitmap
  width: number
  height: number
  cleanup: () => void
}> {
  // Prefer createImageBitmap (handles EXIF orientation cleanly & runs off main thread)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      })
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      }
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file)
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Định dạng ảnh không hợp lệ hoặc bị hỏng.'))
    }
    img.src = objectUrl
  })
}

/**
 * Generates:
 * 1) High-res display WebP/JPEG (e.g. 2048px @ 88% quality) -> stored in IndexedDB
 * 2) Fast gallery/marquee WebP/JPEG thumbnail (e.g. 720px @ 82%) -> stored in IndexedDB
 * 3) Tiny 24px LQIP blur placeholder (~400 bytes) for smooth zero-jank progressive reveal
 */
export async function optimizeAndStoreImage(
  file: File,
  preset: ImageQualityPreset = 'balanced'
): Promise<OptimizedImageResult> {
  const profile = OPTIMIZATION_PROFILES[preset] ?? OPTIMIZATION_PROFILES.balanced
  const useWebp = supportsWebpEncode()
  const mimeType = useWebp ? 'image/webp' : 'image/jpeg'
  const format: 'webp' | 'jpeg' = useWebp ? 'webp' : 'jpeg'

  const decoded = await decodeImageSource(file)
  try {
    const { source, width: srcW, height: srcH } = decoded

    const displayDims = computeTargetDimensions(
      srcW,
      srcH,
      profile.maxDisplayEdge
    )
    const thumbDims = computeTargetDimensions(
      displayDims.width,
      displayDims.height,
      profile.maxThumbEdge
    )
    const blurDims = computeTargetDimensions(displayDims.width, displayDims.height, 24)

    // 1. Progressive high-sharpness full display canvas
    const displayCanvas = resizeStepDown(
      source,
      srcW,
      srcH,
      displayDims.width,
      displayDims.height
    )
    // 2. Fast thumbnail canvas (downscaled cleanly from displayCanvas)
    const thumbCanvas = document.createElement('canvas')
    thumbCanvas.width = thumbDims.width
    thumbCanvas.height = thumbDims.height
    const thumbCtx = thumbCanvas.getContext('2d')!
    thumbCtx.imageSmoothingEnabled = true
    thumbCtx.imageSmoothingQuality = 'high'
    thumbCtx.drawImage(displayCanvas, 0, 0, thumbDims.width, thumbDims.height)

    // 3. Micro 24px blur placeholder (LQIP)
    const blurCanvas = document.createElement('canvas')
    blurCanvas.width = blurDims.width
    blurCanvas.height = blurDims.height
    const blurCtx = blurCanvas.getContext('2d')!
    blurCtx.imageSmoothingEnabled = true
    blurCtx.drawImage(thumbCanvas, 0, 0, blurDims.width, blurDims.height)
    const blurDataUrl = blurCanvas.toDataURL(mimeType, 0.5)

    const [displayBlob, thumbBlob] = await Promise.all([
      canvasToBlob(displayCanvas, mimeType, profile.displayQuality),
      canvasToBlob(thumbCanvas, mimeType, profile.thumbQuality),
    ])

    let src: string
    let thumbSrc: string
    if (getAuthToken()) {
      const uploaded = await apiClient.uploadImageBlobs(
        displayBlob,
        thumbBlob,
        format
      )
      src = uploaded.src
      thumbSrc = uploaded.thumbSrc ?? uploaded.src
    } else {
      const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const [localSrc, localThumb] = await Promise.all([
        saveMediaBlob(`img-${uid}-full`, displayBlob),
        saveMediaBlob(`img-${uid}-thumb`, thumbBlob),
      ])
      src = localSrc
      thumbSrc = localThumb
    }

    const ratio = displayDims.width / displayDims.height
    let aspect: PhotoAspect = 'landscape'
    if (ratio >= 0.88 && ratio <= 1.14) aspect = 'square'
    else if (ratio < 0.88) aspect = 'portrait'

    const originalBytes = file.size
    const optimizedBytes = displayBlob.size
    const savingsPercent =
      originalBytes > 0
        ? Math.max(
            0,
            Math.round(((originalBytes - optimizedBytes) / originalBytes) * 100)
          )
        : 0

    return {
      src,
      thumbSrc,
      blurDataUrl,
      aspect,
      meta: {
        originalBytes,
        optimizedBytes,
        thumbBytes: thumbBlob.size,
        width: displayDims.width,
        height: displayDims.height,
        format,
        savingsPercent,
      },
    }
  } finally {
    decoded.cleanup()
  }
}

export interface UploadedFaviconResult {
  src: string
  bytes: number
  format: string
}

/**
 * Prepares and uploads a site favicon:
 * - Preserves `.ico` and `.svg` files directly for vector/multi-size fidelity.
 * - Center-crops and scales raster images (PNG/WebP/JPG) to crisp 192×192 PNG
 *   (preserving transparency) for universal browser tab & Apple Touch Icon support.
 */
export async function optimizeAndUploadFavicon(
  file: File
): Promise<UploadedFaviconResult> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Dung lượng tệp favicon tối đa 5MB.')
  }

  const lowerName = file.name.toLowerCase()
  const mime = file.type.toLowerCase()

  const isIco =
    lowerName.endsWith('.ico') ||
    mime === 'image/x-icon' ||
    mime === 'image/vnd.microsoft.icon'
  const isSvg = lowerName.endsWith('.svg') || mime === 'image/svg+xml'

  if (isIco || isSvg) {
    const filename = isIco ? 'favicon.ico' : 'favicon.svg'
    const uploaded = await apiClient.uploadFavicon(file, filename)
    return {
      src: uploaded.src,
      bytes: file.size,
      format: isIco ? 'ICO' : 'SVG',
    }
  }

  const decoded = await decodeImageSource(file)
  try {
    const { source, width: srcW, height: srcH } = decoded
    const cropSize = Math.min(srcW, srcH)
    const sx = Math.floor((srcW - cropSize) / 2)
    const sy = Math.floor((srcH - cropSize) / 2)

    const targetSize = 192
    const canvas = document.createElement('canvas')
    canvas.width = targetSize
    canvas.height = targetSize
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, sx, sy, cropSize, cropSize, 0, 0, targetSize, targetSize)

    const pngBlob = await canvasToBlob(canvas, 'image/png', 1)
    const uploaded = await apiClient.uploadFavicon(pngBlob, 'favicon.png')
    return {
      src: uploaded.src,
      bytes: pngBlob.size,
      format: 'PNG 192×192',
    }
  } finally {
    decoded.cleanup()
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
