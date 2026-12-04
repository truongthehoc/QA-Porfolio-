import fs from 'node:fs'
import path from 'node:path'

/**
 * Resolves the persistent upload directory from UPLOAD_DIR (.env).
 * Defaults to ./storage/uploads (gitignored and completely outside dist/ & public/)
 * so deploying new code never touches or deletes uploaded images.
 */
export function getUploadRootDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim() || './storage/uploads'
  const resolved = path.resolve(process.cwd(), configured)
  fs.mkdirSync(resolved, { recursive: true })
  return resolved
}

export function getUploadSubdirForNow(): {
  absDir: string
  relPosixDir: string
} {
  const now = new Date()
  const yyyy = String(now.getFullYear())
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const absDir = path.join(getUploadRootDir(), yyyy, mm)
  fs.mkdirSync(absDir, { recursive: true })
  return { absDir, relPosixDir: `${yyyy}/${mm}` }
}

export function resolveUploadedFilePath(url?: string | null): string | null {
  if (!url || !url.startsWith('/uploads/')) return null
  const root = getUploadRootDir()
  const relativePath = url.slice('/uploads/'.length)
  const target = path.resolve(root, relativePath)
  const normalizedRoot = root.endsWith(path.sep) ? root : `${root}${path.sep}`
  if (!target.startsWith(normalizedRoot)) return null
  return target
}

/**
 * Safely deletes an uploaded image if and only if its URL starts with /uploads/
 * and resolves inside getUploadRootDir() (prevents path traversal).
 */
export function deleteUploadedUrl(url?: string | null): boolean {
  const target = resolveUploadedFilePath(url)
  if (!target) return false
  try {
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      fs.unlinkSync(target)
      return true
    }
  } catch {
    // ignore unlink errors
  }
  return false
}

export function getUploadStats(): {
  uploadDir: string
  fileCount: number
  totalBytes: number
} {
  const root = getUploadRootDir()
  let fileCount = 0
  let totalBytes = 0

  const walk = (dir: string) => {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else if (entry.isFile()) {
        try {
          const stat = fs.statSync(full)
          fileCount++
          totalBytes += stat.size
        } catch {
          // ignore
        }
      }
    }
  }

  walk(root)
  return { uploadDir: root, fileCount, totalBytes }
}

export function readUploadAsDataUrl(url: string): string | null {
  if (!url.startsWith('/uploads/')) return null
  const root = getUploadRootDir()
  const relativePath = url.slice('/uploads/'.length)
  const target = path.resolve(root, relativePath)
  const normalizedRoot = root.endsWith(path.sep) ? root : `${root}${path.sep}`
  if (!target.startsWith(normalizedRoot)) return null
  try {
    if (!fs.existsSync(target)) return null
    const buf = fs.readFileSync(target)
    const ext = path.extname(target).toLowerCase()
    const mime =
      ext === '.webp'
        ? 'image/webp'
        : ext === '.png'
          ? 'image/png'
          : ext === '.ico'
            ? 'image/x-icon'
            : ext === '.svg'
              ? 'image/svg+xml'
              : ext === '.gif'
                ? 'image/gif'
                : 'image/jpeg'
    return `data:${mime};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

export function writeUploadFromDataUrl(
  url: string,
  dataUrl: string
): boolean {
  if (!url.startsWith('/uploads/')) return false
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) return false
  const root = getUploadRootDir()
  const relativePath = url.slice('/uploads/'.length)
  const target = path.resolve(root, relativePath)
  const normalizedRoot = root.endsWith(path.sep) ? root : `${root}${path.sep}`
  if (!target.startsWith(normalizedRoot)) return false
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, Buffer.from(match[2], 'base64'))
    return true
  } catch {
    return false
  }
}
