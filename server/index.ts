import 'dotenv/config'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import multer from 'multer'
import type { RowDataPacket } from 'mysql2/promise'
import {
  addActivityLog,
  ensureDb,
  getDbConfig,
  getLastDbError,
  hashPassword,
  loadFullPortfolioState,
  seedFullState,
  toMysqlDateTime,
  verifyPassword,
} from './db'
import {
  deleteUploadedUrl,
  getUploadRootDir,
  getUploadStats,
  getUploadSubdirForNow,
  readUploadAsDataUrl,
  resolveUploadedFilePath,
  writeUploadFromDataUrl,
} from './mediaDir'
import { injectPortfolioHtml, parseLangCookie } from './htmlInjector'
import {
  createDefaultState,
  extractEquipmentFromPhotos,
  getTodayDateStr,
} from '../src/services/portfolioStore'
import type {
  AboutConfig,
  AdminRole,
  AdminUser,
  BrandConfig,
  CategoryItem,
  EquipmentType,
  PortfolioState,
  SystemSettings,
} from '../src/types/cms'
import type { PhotoItem } from '../src/data/portfolio'

const app = express()
const PORT = Number(process.env.PORT || 3001)

app.use(cors())
app.use(express.json({ limit: '50mb' }))
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
  res.setHeader('Pragma', 'no-cache')
  res.setHeader('Expires', '0')
  next()
})

// Fast in-memory cache for public portfolio state (used by HTML SSR meta/bootstrap & public API)
const PUBLIC_CACHE_TTL_MS = 30_000
let publicStateCache: { state: PortfolioState; expiresAt: number } | null = null

function invalidatePublicCache() {
  publicStateCache = null
}

async function getCachedPublicState(): Promise<PortfolioState> {
  const now = Date.now()
  if (publicStateCache && publicStateCache.expiresAt > now) {
    return publicStateCache.state
  }
  const conn = await ensureDb()
  const state = await loadFullPortfolioState(conn, false)
  publicStateCache = { state, expiresAt: now + PUBLIC_CACHE_TTL_MS }
  return state
}

// Automatically invalidate public cache after any admin mutation
app.use('/api/admin', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.on('finish', invalidatePublicCache)
  }
  next()
})

// Ensure upload directory exists at startup & serve it at /uploads
// Completely separate from dist/ and public/ so code deploys never overwrite uploads!
const uploadRoot = getUploadRootDir()
app.use(
  '/uploads',
  express.static(uploadRoot, {
    maxAge: '365d',
    immutable: true,
    fallthrough: false,
  })
)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB per file
  },
})

interface AuthedRequest extends Request {
  adminUser?: AdminUser
  authToken?: string
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization
  if (!header) return null
  const [scheme, token] = header.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null
  return token.trim()
}

async function resolveSessionUser(token: string | null): Promise<AdminUser | null> {
  if (!token) return null
  const conn = await ensureDb()
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT u.id, u.name, u.email, u.role, u.status, u.last_login, u.created_at
     FROM admin_sessions s
     INNER JOIN admin_users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > NOW() AND u.status = 'active'
     LIMIT 1`,
    [token]
  )
  const row = rows[0]
  if (!row) return null
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    password: '',
    role: row.role as AdminRole,
    status: 'active',
    lastLogin: row.last_login ? new Date(row.last_login).toISOString() : '',
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : '',
  }
}

async function requireAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req)
    const user = await resolveSessionUser(token)
    if (!user) {
      res.status(401).json({
        ok: false,
        message: 'Phiên đăng nhập quản trị không hợp lệ hoặc đã hết hạn.',
      })
      return
    }
    req.adminUser = user
    req.authToken = token ?? undefined
    next()
  } catch (err) {
    res.status(503).json({
      ok: false,
      message:
        err instanceof Error
          ? `Lỗi kết nối MySQL: ${err.message}`
          : 'Không thể kết nối cơ sở dữ liệu MySQL.',
    })
  }
}

function sendDbError(res: Response, err: unknown) {
  const message =
    err instanceof Error ? err.message : 'Lỗi máy chủ hoặc kết nối MySQL.'
  res.status(503).json({ ok: false, message })
}

// ============================================================================
// Health & Storage Status
// ============================================================================
app.get('/api/health', async (_req, res) => {
  const cfg = getDbConfig()
  const stats = getUploadStats()
  try {
    const conn = await ensureDb()
    await conn.query('SELECT 1')
    const [[photoCountRow]] = await conn.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM photos'
    )
    const [[userCountRow]] = await conn.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM admin_users'
    )
    res.json({
      ok: true,
      dbConnected: true,
      dbHost: cfg.host,
      dbPort: cfg.port,
      dbName: cfg.database,
      photoCount: Number(photoCountRow?.cnt ?? 0),
      userCount: Number(userCountRow?.cnt ?? 0),
      uploadDir: stats.uploadDir,
      uploadFileCount: stats.fileCount,
      uploadTotalBytes: stats.totalBytes,
      error: null,
    })
  } catch (err) {
    res.json({
      ok: false,
      dbConnected: false,
      dbHost: cfg.host,
      dbPort: cfg.port,
      dbName: cfg.database,
      photoCount: 0,
      userCount: 0,
      uploadDir: stats.uploadDir,
      uploadFileCount: stats.fileCount,
      uploadTotalBytes: stats.totalBytes,
      error:
        err instanceof Error
          ? err.message
          : getLastDbError() || 'Không thể kết nối MySQL.',
    })
  }
})

// ============================================================================
// Public Portfolio State & Analytics
// ============================================================================
app.get('/api/portfolio', async (req, res) => {
  try {
    const token = extractBearerToken(req)
    const authedUser = token ? await resolveSessionUser(token) : null
    if (authedUser) {
      const conn = await ensureDb()
      const state = await loadFullPortfolioState(conn, true)
      res.json({ ok: true, state, currentUser: authedUser })
      return
    }
    const state = await getCachedPublicState()
    res.json({ ok: true, state, currentUser: null })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post('/api/analytics/visit', async (req, res) => {
  try {
    const conn = await ensureDb()
    const [[settingsRow]] = await conn.query<RowDataPacket[]>(
      'SELECT track_analytics FROM system_settings WHERE id = 1'
    )
    if (settingsRow && !settingsRow.track_analytics) {
      res.json({ ok: true, skipped: true })
      return
    }
    const lang = req.body?.lang === 'en' ? 'en' : 'vi'
    const today = getTodayDateStr()

    await conn.query(
      `UPDATE analytics_meta
       SET total_visits = total_visits + 1,
           ${lang === 'en' ? 'lang_en = lang_en + 1' : 'lang_vi = lang_vi + 1'}
       WHERE id = 1`
    )
    await conn.query(
      `INSERT INTO analytics_daily (date_key, label, visits, photo_views)
       VALUES (?, ?, 1, 0)
       ON DUPLICATE KEY UPDATE visits = visits + 1`,
      [today.date, today.label]
    )
    res.json({ ok: true })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post('/api/analytics/photo-view', async (req, res) => {
  try {
    const photoId = String(req.body?.photoId || '').trim()
    if (!photoId) {
      res.status(400).json({ ok: false, message: 'Thiếu photoId' })
      return
    }
    const conn = await ensureDb()
    const [[settingsRow]] = await conn.query<RowDataPacket[]>(
      'SELECT track_analytics FROM system_settings WHERE id = 1'
    )
    if (settingsRow && !settingsRow.track_analytics) {
      res.json({ ok: true, skipped: true })
      return
    }

    const today = getTodayDateStr()
    await conn.query(
      'UPDATE photos SET views_count = views_count + 1 WHERE id = ?',
      [photoId]
    )
    await conn.query(
      'UPDATE analytics_meta SET total_photo_views = total_photo_views + 1 WHERE id = 1'
    )
    await conn.query(
      `INSERT INTO analytics_daily (date_key, label, visits, photo_views)
       VALUES (?, ?, 0, 1)
       ON DUPLICATE KEY UPDATE photo_views = photo_views + 1`,
      [today.date, today.label]
    )
    res.json({ ok: true })
  } catch (err) {
    sendDbError(res, err)
  }
})

// ============================================================================
// Authentication (MySQL Sessions + scrypt Passwords)
// ============================================================================
app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')
    if (!email || !password) {
      res.status(400).json({ ok: false, message: 'Vui lòng nhập email và mật khẩu.' })
      return
    }

    const conn = await ensureDb()
    const [rows] = await conn.query<RowDataPacket[]>(
      'SELECT * FROM admin_users WHERE LOWER(email) = ? LIMIT 1',
      [email]
    )
    const found = rows[0]
    if (!found || !verifyPassword(password, String(found.password_hash))) {
      res.status(401).json({
        ok: false,
        message: 'Email hoặc mật khẩu chưa chính xác.',
      })
      return
    }
    if (found.status !== 'active') {
      res.status(403).json({
        ok: false,
        message: 'Tài khoản này đang bị tạm khóa.',
      })
      return
    }

    const token = crypto.randomBytes(36).toString('hex')
    await conn.query(
      `INSERT INTO admin_sessions (token, user_id, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))`,
      [token, found.id]
    )
    await conn.query(
      'UPDATE admin_users SET last_login = NOW() WHERE id = ?',
      [found.id]
    )
    await addActivityLog(
      conn,
      String(found.name),
      `Đăng nhập hệ thống (${found.email})`,
      'auth'
    )

    const state = await loadFullPortfolioState(conn, true)
    const user = state.users.find((u) => u.id === String(found.id)) ?? null
    res.json({ ok: true, token, user, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post('/api/auth/logout', async (req, res) => {
  try {
    const token = extractBearerToken(req)
    if (token) {
      const conn = await ensureDb()
      await conn.query('DELETE FROM admin_sessions WHERE token = ?', [token])
    }
    res.json({ ok: true })
  } catch (err) {
    sendDbError(res, err)
  }
})

// ============================================================================
// Persistent Image Upload to UPLOAD_DIR (deploy-safe)
// ============================================================================
app.post(
  '/api/admin/upload',
  requireAdmin,
  upload.fields([
    { name: 'display', maxCount: 1 },
    { name: 'thumb', maxCount: 1 },
  ]),
  (req: AuthedRequest, res: Response) => {
    try {
      const files = req.files as
        | Record<string, Express.Multer.File[]>
        | undefined
      const displayFile = files?.display?.[0]
      if (!displayFile) {
        res.status(400).json({ ok: false, message: 'Thiếu tệp ảnh tải lên.' })
        return
      }

      const ext =
        displayFile.mimetype === 'image/webp'
          ? '.webp'
          : displayFile.mimetype === 'image/png'
            ? '.png'
            : '.jpg'

      const { absDir, relPosixDir } = getUploadSubdirForNow()
      const stamp = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`
      const displayName = `img-${stamp}${ext}`
      fs.writeFileSync(path.join(absDir, displayName), displayFile.buffer)
      const src = `/uploads/${relPosixDir}/${displayName}`

      let thumbSrc: string | undefined
      const thumbFile = files?.thumb?.[0]
      if (thumbFile) {
        const thumbExt =
          thumbFile.mimetype === 'image/webp'
            ? '.webp'
            : thumbFile.mimetype === 'image/png'
              ? '.png'
              : '.jpg'
        const thumbName = `img-${stamp}-thumb${thumbExt}`
        fs.writeFileSync(path.join(absDir, thumbName), thumbFile.buffer)
        thumbSrc = `/uploads/${relPosixDir}/${thumbName}`
      }

      res.json({ ok: true, src, thumbSrc })
    } catch (err) {
      sendDbError(res, err)
    }
  }
)

app.post(
  '/api/admin/upload-favicon',
  requireAdmin,
  upload.single('favicon'),
  (req: AuthedRequest, res: Response) => {
    try {
      const file = req.file
      if (!file) {
        res.status(400).json({ ok: false, message: 'Thiếu tệp favicon tải lên.' })
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        res.status(400).json({
          ok: false,
          message: 'Dung lượng favicon tối đa là 5MB.',
        })
        return
      }

      const originalExt = path.extname(file.originalname || '').toLowerCase()
      const mime = (file.mimetype || '').toLowerCase()

      let ext = ''
      if (
        mime === 'image/x-icon' ||
        mime === 'image/vnd.microsoft.icon' ||
        originalExt === '.ico'
      ) {
        ext = '.ico'
      } else if (mime === 'image/svg+xml' || originalExt === '.svg') {
        ext = '.svg'
      } else if (mime === 'image/png' || originalExt === '.png') {
        ext = '.png'
      } else if (mime === 'image/webp' || originalExt === '.webp') {
        ext = '.webp'
      } else if (
        mime === 'image/jpeg' ||
        mime === 'image/jpg' ||
        originalExt === '.jpg' ||
        originalExt === '.jpeg'
      ) {
        ext = '.jpg'
      }

      if (!ext) {
        res.status(400).json({
          ok: false,
          message: 'Định dạng không hỗ trợ. Vui lòng dùng .ico, .png, .svg, .webp hoặc .jpg.',
        })
        return
      }

      const { absDir, relPosixDir } = getUploadSubdirForNow()
      const stamp = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`
      const fileName = `favicon-${stamp}${ext}`
      fs.writeFileSync(path.join(absDir, fileName), file.buffer)
      const src = `/uploads/${relPosixDir}/${fileName}`

      res.json({ ok: true, src })
    } catch (err) {
      sendDbError(res, err)
    }
  }
)

// ============================================================================
// Admin Mutations — Photos
// ============================================================================
app.post('/api/admin/photos', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const photo = req.body as PhotoItem
    // Shift existing photos down so new photo appears at top (sort_order = 0)
    await conn.query('UPDATE photos SET sort_order = sort_order + 1')
    await conn.query(
      `INSERT INTO photos (
        id, title_vi, title_en, category_id, src, thumb_src, blur_data_url,
        image_meta_json, aspect, year, location_vi, location_en,
        camera, lens, settings, story_vi, story_en, featured_in_hero,
        sort_order, views_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
      [
        photo.id,
        photo.title.vi,
        photo.title.en,
        photo.category,
        photo.src,
        photo.thumbSrc ?? null,
        photo.blurDataUrl ?? null,
        photo.imageMeta ? JSON.stringify(photo.imageMeta) : null,
        photo.aspect,
        photo.year,
        photo.location.vi,
        photo.location.en,
        photo.camera,
        photo.lens,
        photo.settings,
        photo.story.vi,
        photo.story.en,
        photo.featuredInHero ? 1 : 0,
      ]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Thêm tác phẩm mới "${photo.title.vi}"`,
      'works'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.put('/api/admin/photos/:id', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const id = req.params.id
    const patch = req.body as Partial<PhotoItem>

    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT * FROM photos WHERE id = ?',
      [id]
    )
    if (!existing) {
      res.status(404).json({ ok: false, message: 'Không tìm thấy tác phẩm.' })
      return
    }

    // If image was replaced, clean up old uploaded files safely
    if (patch.src && patch.src !== existing.src) {
      deleteUploadedUrl(String(existing.src))
    }
    if (patch.thumbSrc !== undefined && patch.thumbSrc !== existing.thumb_src) {
      deleteUploadedUrl(existing.thumb_src ? String(existing.thumb_src) : null)
    }

    await conn.query(
      `UPDATE photos SET
        title_vi = ?, title_en = ?, category_id = ?, src = ?, thumb_src = ?,
        blur_data_url = ?, image_meta_json = ?, aspect = ?, year = ?,
        location_vi = ?, location_en = ?, camera = ?, lens = ?, settings = ?,
        story_vi = ?, story_en = ?, featured_in_hero = ?
      WHERE id = ?`,
      [
        patch.title?.vi ?? existing.title_vi,
        patch.title?.en ?? existing.title_en,
        patch.category ?? existing.category_id,
        patch.src ?? existing.src,
        patch.thumbSrc !== undefined ? patch.thumbSrc ?? null : existing.thumb_src,
        patch.blurDataUrl !== undefined
          ? patch.blurDataUrl ?? null
          : existing.blur_data_url,
        patch.imageMeta !== undefined
          ? patch.imageMeta
            ? JSON.stringify(patch.imageMeta)
            : null
          : existing.image_meta_json,
        patch.aspect ?? existing.aspect,
        patch.year ?? existing.year,
        patch.location?.vi ?? existing.location_vi,
        patch.location?.en ?? existing.location_en,
        patch.camera ?? existing.camera,
        patch.lens ?? existing.lens,
        patch.settings ?? existing.settings,
        patch.story?.vi ?? existing.story_vi,
        patch.story?.en ?? existing.story_en,
        patch.featuredInHero !== undefined
          ? patch.featuredInHero
            ? 1
            : 0
          : existing.featured_in_hero,
        id,
      ]
    )

    const isBannerOnly =
      patch.featuredInHero !== undefined && Object.keys(patch).length === 1
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Cập nhật tác phẩm "${patch.title?.vi ?? existing.title_vi}"`,
      isBannerOnly ? 'banner' : 'works'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.delete('/api/admin/photos/:id', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const id = req.params.id
    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT title_vi, src, thumb_src FROM photos WHERE id = ?',
      [id]
    )
    if (existing) {
      deleteUploadedUrl(String(existing.src))
      deleteUploadedUrl(existing.thumb_src ? String(existing.thumb_src) : null)
      await conn.query('DELETE FROM photos WHERE id = ?', [id])
      await addActivityLog(
        conn,
        req.adminUser!.name,
        `Xóa tác phẩm "${existing.title_vi}"`,
        'works'
      )
    }
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post('/api/admin/photos/reorder', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const { id, direction } = req.body as { id: string; direction: 'up' | 'down' }
    const [rows] = await conn.query<RowDataPacket[]>(
      'SELECT id FROM photos ORDER BY sort_order ASC, created_at DESC'
    )
    const ids = rows.map((r) => String(r.id))
    const idx = ids.indexOf(id)
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1
    if (idx >= 0 && targetIdx >= 0 && targetIdx < ids.length) {
      const [moved] = ids.splice(idx, 1)
      ids.splice(targetIdx, 0, moved)
      for (let i = 0; i < ids.length; i++) {
        await conn.query('UPDATE photos SET sort_order = ? WHERE id = ?', [
          i,
          ids[i],
        ])
      }
      await addActivityLog(
        conn,
        req.adminUser!.name,
        'Thay đổi thứ tự hiển thị tác phẩm',
        'works'
      )
    }
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post(
  '/api/admin/photos/reorder-banner',
  requireAdmin,
  async (req: AuthedRequest, res) => {
    try {
      const conn = await ensureDb()
      const { id, direction } = req.body as { id: string; direction: 'up' | 'down' }
      const [rows] = await conn.query<RowDataPacket[]>(
        'SELECT id, featured_in_hero FROM photos ORDER BY sort_order ASC, created_at DESC'
      )
      const ids = rows.map((r) => String(r.id))
      const featuredIndices = rows
        .map((r, idx) => (r.featured_in_hero ? idx : -1))
        .filter((idx) => idx >= 0)
      const posInFeatured = featuredIndices.findIndex((idx) => ids[idx] === id)
      const targetPos = direction === 'up' ? posInFeatured - 1 : posInFeatured + 1
      if (
        posInFeatured >= 0 &&
        targetPos >= 0 &&
        targetPos < featuredIndices.length
      ) {
        const idxA = featuredIndices[posInFeatured]
        const idxB = featuredIndices[targetPos]
        const temp = ids[idxA]
        ids[idxA] = ids[idxB]
        ids[idxB] = temp
        for (let i = 0; i < ids.length; i++) {
          await conn.query('UPDATE photos SET sort_order = ? WHERE id = ?', [
            i,
            ids[i],
          ])
        }
        await addActivityLog(
          conn,
          req.adminUser!.name,
          'Sắp xếp thứ tự slide Banner',
          'banner'
        )
      }
      const state = await loadFullPortfolioState(conn, true)
      res.json({ ok: true, state })
    } catch (err) {
      sendDbError(res, err)
    }
  }
)

// ============================================================================
// Admin Mutations — Categories
// ============================================================================
app.post('/api/admin/categories', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const category = req.body as CategoryItem
    const [[maxRow]] = await conn.query<RowDataPacket[]>(
      'SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM categories'
    )
    const nextOrder = Number(maxRow?.maxOrder ?? 0) + 1
    await conn.query(
      `INSERT INTO categories (
        id, short_label_vi, short_label_en, description_vi, description_en,
        visible, is_system, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        category.id,
        category.shortLabel.vi,
        category.shortLabel.en,
        category.description.vi,
        category.description.en,
        category.visible ? 1 : 0,
        category.isSystem ? 1 : 0,
        nextOrder,
      ]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Thêm thể loại "${category.shortLabel.vi}"`,
      'categories'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.put('/api/admin/categories/:id', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const id = req.params.id
    const patch = req.body as Partial<CategoryItem>
    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT * FROM categories WHERE id = ?',
      [id]
    )
    if (!existing) {
      res.status(404).json({ ok: false, message: 'Không tìm thấy thể loại.' })
      return
    }
    await conn.query(
      `UPDATE categories SET
        short_label_vi = ?, short_label_en = ?, description_vi = ?, description_en = ?, visible = ?
      WHERE id = ?`,
      [
        patch.shortLabel?.vi ?? existing.short_label_vi,
        patch.shortLabel?.en ?? existing.short_label_en,
        patch.description?.vi ?? existing.description_vi,
        patch.description?.en ?? existing.description_en,
        patch.visible !== undefined ? (patch.visible ? 1 : 0) : existing.visible,
        id,
      ]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Cập nhật thể loại (${id})`,
      'categories'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.delete(
  '/api/admin/categories/:id',
  requireAdmin,
  async (req: AuthedRequest, res) => {
    try {
      const conn = await ensureDb()
      const id = req.params.id
      await conn.query('DELETE FROM categories WHERE id = ? AND is_system = 0', [
        id,
      ])
      await addActivityLog(
        conn,
        req.adminUser!.name,
        `Xóa thể loại (${id})`,
        'categories'
      )
      const state = await loadFullPortfolioState(conn, true)
      res.json({ ok: true, state })
    } catch (err) {
      sendDbError(res, err)
    }
  }
)

// ============================================================================
// Admin Mutations — Equipment Catalog (Cameras & Lenses)
// ============================================================================
app.post('/api/admin/equipment', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const rawType = req.body?.type
    const type: EquipmentType = rawType === 'lens' ? 'lens' : 'camera'
    const name = String(req.body?.name ?? '').trim()
    const typeLabel = type === 'lens' ? 'Ống kính' : 'Máy ảnh'

    if (!name) {
      res.status(400).json({ ok: false, message: `Vui lòng nhập tên ${typeLabel.toLowerCase()}.` })
      return
    }

    const [dupRows] = await conn.query<RowDataPacket[]>(
      'SELECT id FROM equipment WHERE type = ? AND LOWER(name) = LOWER(?) LIMIT 1',
      [type, name]
    )
    if (dupRows.length > 0) {
      res.status(400).json({
        ok: false,
        message: `${typeLabel} "${name}" đã tồn tại trong danh mục.`,
      })
      return
    }

    const [[maxRow]] = await conn.query<RowDataPacket[]>(
      'SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM equipment WHERE type = ?',
      [type]
    )
    const nextOrder = Number(maxRow?.maxOrder ?? -1) + 1
    const id =
      typeof req.body?.id === 'string' && req.body.id.trim()
        ? req.body.id.trim()
        : `eq-${type === 'lens' ? 'lens' : 'cam'}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`

    await conn.query(
      'INSERT INTO equipment (id, type, name, sort_order) VALUES (?, ?, ?, ?)',
      [id, type, name, nextOrder]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Thêm ${typeLabel.toLowerCase()} "${name}" vào danh mục thiết bị`,
      'equipment'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.put('/api/admin/equipment/:id', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const id = req.params.id
    const name = String(req.body?.name ?? '').trim()

    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT * FROM equipment WHERE id = ?',
      [id]
    )
    if (!existing) {
      res.status(404).json({ ok: false, message: 'Không tìm thấy thiết bị.' })
      return
    }

    const type: EquipmentType = existing.type === 'lens' ? 'lens' : 'camera'
    const typeLabel = type === 'lens' ? 'Ống kính' : 'Máy ảnh'

    if (!name) {
      res.status(400).json({ ok: false, message: `Vui lòng nhập tên ${typeLabel.toLowerCase()}.` })
      return
    }

    const [dupRows] = await conn.query<RowDataPacket[]>(
      'SELECT id FROM equipment WHERE type = ? AND LOWER(name) = LOWER(?) AND id <> ? LIMIT 1',
      [type, name, id]
    )
    if (dupRows.length > 0) {
      res.status(400).json({
        ok: false,
        message: `${typeLabel} "${name}" đã tồn tại trong danh mục.`,
      })
      return
    }

    await conn.query('UPDATE equipment SET name = ? WHERE id = ?', [name, id])
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Cập nhật ${typeLabel.toLowerCase()} "${existing.name}" → "${name}"`,
      'equipment'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.delete(
  '/api/admin/equipment/:id',
  requireAdmin,
  async (req: AuthedRequest, res) => {
    try {
      const conn = await ensureDb()
      const id = req.params.id
      const [[existing]] = await conn.query<RowDataPacket[]>(
        'SELECT type, name FROM equipment WHERE id = ?',
        [id]
      )
      if (existing) {
        const typeLabel = existing.type === 'lens' ? 'ống kính' : 'máy ảnh'
        await conn.query('DELETE FROM equipment WHERE id = ?', [id])
        await addActivityLog(
          conn,
          req.adminUser!.name,
          `Xóa ${typeLabel} "${existing.name}" khỏi danh mục thiết bị`,
          'equipment'
        )
      }
      const state = await loadFullPortfolioState(conn, true)
      res.json({ ok: true, state })
    } catch (err) {
      sendDbError(res, err)
    }
  }
)

// ============================================================================
// Admin Mutations — Brand, About, Settings
// ============================================================================
app.put('/api/admin/brand', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const { brand, section } = req.body as {
      brand: BrandConfig
      section?: 'about' | 'system'
    }
    const cleanName = brand.name.trim()
    const nextFaviconSrc = (brand.faviconSrc ?? '').trim()

    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT favicon_src FROM brand_config WHERE id = 1'
    )
    const prevFaviconSrc = existing?.favicon_src ? String(existing.favicon_src) : ''
    if (prevFaviconSrc && prevFaviconSrc !== nextFaviconSrc) {
      deleteUploadedUrl(prevFaviconSrc)
    }

    await conn.query(
      `UPDATE brand_config SET
        name = ?, monogram = ?, favicon_src = ?, page_title_vi = ?, page_title_en = ?,
        tagline_vi = ?, tagline_en = ?, location_vi = ?, location_en = ?,
        email = ?, phone = ?, instagram = ?, instagram_handle = ?,
        facebook = ?, copyright_year = ?
      WHERE id = 1`,
      [
        cleanName,
        brand.monogram.trim().toUpperCase(),
        nextFaviconSrc,
        brand.pageTitle.vi,
        brand.pageTitle.en,
        brand.tagline.vi,
        brand.tagline.en,
        brand.location.vi,
        brand.location.en,
        brand.email,
        brand.phone,
        brand.instagram,
        brand.instagramHandle,
        brand.facebook,
        brand.copyrightYear,
      ]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Cập nhật thương hiệu "${cleanName}"`,
      section ?? 'system'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.put('/api/admin/about', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const about = req.body as AboutConfig
    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT portrait_src FROM about_config WHERE id = 1'
    )
    if (existing && about.portraitSrc && about.portraitSrc !== existing.portrait_src) {
      deleteUploadedUrl(String(existing.portrait_src))
    }
    await conn.query(
      `UPDATE about_config SET
        eyebrow_vi = ?, eyebrow_en = ?, heading_lead_vi = ?, heading_lead_en = ?,
        heading_accent_vi = ?, heading_accent_en = ?, portrait_src = ?,
        paragraphs_vi = ?, paragraphs_en = ?, stats_json = ?
      WHERE id = 1`,
      [
        about.eyebrow.vi,
        about.eyebrow.en,
        about.headingLead.vi,
        about.headingLead.en,
        about.headingAccent.vi,
        about.headingAccent.en,
        about.portraitSrc,
        JSON.stringify(about.paragraphs.vi),
        JSON.stringify(about.paragraphs.en),
        JSON.stringify(
          (about.stats ?? []).map((s) => ({
            ...s,
            enabled: s.enabled !== false,
          }))
        ),
      ]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      'Cập nhật hồ sơ About & chỉ số thống kê',
      'about'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.put('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const patch = req.body as Partial<SystemSettings>
    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT * FROM system_settings WHERE id = 1'
    )
    await conn.query(
      `UPDATE system_settings SET
        default_language = ?, banner_interval_ms = ?, enable_autonomous_motion = ?,
        track_analytics = ?, image_quality_preset = ?, last_backup_at = ?
      WHERE id = 1`,
      [
        patch.defaultLanguage ?? existing?.default_language ?? 'vi',
        patch.bannerIntervalMs ?? existing?.banner_interval_ms ?? 5600,
        patch.enableAutonomousMotion !== undefined
          ? patch.enableAutonomousMotion
            ? 1
            : 0
          : existing?.enable_autonomous_motion ?? 1,
        patch.trackAnalytics !== undefined
          ? patch.trackAnalytics
            ? 1
            : 0
          : existing?.track_analytics ?? 1,
        patch.imageQualityPreset ?? existing?.image_quality_preset ?? 'balanced',
        patch.lastBackupAt !== undefined
          ? toMysqlDateTime(patch.lastBackupAt)
          : existing?.last_backup_at ?? null,
      ]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      'Cập nhật cấu hình hệ thống',
      'system'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

// ============================================================================
// Admin Mutations — Users
// ============================================================================
app.post('/api/admin/users', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const body = req.body as Omit<AdminUser, 'id' | 'createdAt' | 'lastLogin'>
    const id = `u-${Date.now()}`
    const passHash = hashPassword(body.password)
    await conn.query(
      `INSERT INTO admin_users (id, name, email, password_hash, role, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.name.trim(),
        body.email.trim().toLowerCase(),
        passHash,
        body.role,
        body.status ?? 'active',
      ]
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Tạo tài khoản quản trị ${body.email.trim().toLowerCase()}`,
      'users'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.put('/api/admin/users/:id', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const id = req.params.id
    const patch = req.body as Partial<AdminUser>
    const [[existing]] = await conn.query<RowDataPacket[]>(
      'SELECT * FROM admin_users WHERE id = ?',
      [id]
    )
    if (!existing) {
      res.status(404).json({ ok: false, message: 'Không tìm thấy tài khoản.' })
      return
    }
    const nextPasswordHash =
      patch.password && patch.password.trim().length > 0
        ? hashPassword(patch.password.trim())
        : existing.password_hash

    await conn.query(
      `UPDATE admin_users SET name = ?, email = ?, password_hash = ?, role = ?, status = ?
       WHERE id = ?`,
      [
        patch.name?.trim() ?? existing.name,
        patch.email?.trim().toLowerCase() ?? existing.email,
        nextPasswordHash,
        patch.role ?? existing.role,
        patch.status ?? existing.status,
        id,
      ]
    )

    if (patch.status === 'inactive') {
      await conn.query('DELETE FROM admin_sessions WHERE user_id = ?', [id])
    }

    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Cập nhật tài khoản quản trị (${patch.name?.trim() ?? existing.name})`,
      'users'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.delete('/api/admin/users/:id', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const id = req.params.id
    if (id === req.adminUser!.id) {
      res
        .status(400)
        .json({ ok: false, message: 'Không thể tự xóa tài khoản đang đăng nhập.' })
      return
    }
    await conn.query('DELETE FROM admin_sessions WHERE user_id = ?', [id])
    await conn.query('DELETE FROM admin_users WHERE id = ?', [id])
    await addActivityLog(
      conn,
      req.adminUser!.name,
      'Xóa tài khoản quản trị',
      'users'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

// ============================================================================
// Backup / Restore / Factory Reset
// ============================================================================
app.get('/api/admin/backup', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const nowIso = new Date().toISOString()
    await conn.query(
      'UPDATE system_settings SET last_backup_at = NOW() WHERE id = 1'
    )
    await addActivityLog(
      conn,
      req.adminUser!.name,
      'Xuất bản sao lưu MySQL & thư mục ảnh upload (JSON)',
      'system'
    )
    const state = await loadFullPortfolioState(conn, true)
    const uploads: Record<string, string> = {}
    const urls = new Set<string>()
    if (state.brand.faviconSrc?.startsWith('/uploads/')) {
      urls.add(state.brand.faviconSrc)
    }
    if (state.about.portraitSrc.startsWith('/uploads/')) {
      urls.add(state.about.portraitSrc)
    }
    for (const p of state.photos) {
      if (p.src.startsWith('/uploads/')) urls.add(p.src)
      if (p.thumbSrc?.startsWith('/uploads/')) urls.add(p.thumbSrc)
    }
    for (const u of urls) {
      const dataUrl = readUploadAsDataUrl(u)
      if (dataUrl) uploads[u] = dataUrl
    }
    res.json({
      ok: true,
      backup: {
        ...state,
        settings: { ...state.settings, lastBackupAt: nowIso },
        uploads,
      },
      state,
    })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post('/api/admin/restore', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const payload = req.body as Partial<PortfolioState> & {
      uploads?: Record<string, string>
    }
    if (!payload.brand || !Array.isArray(payload.photos) || !payload.about) {
      res.status(400).json({
        ok: false,
        message: 'File JSON không đúng cấu trúc sao lưu của Portfolio.',
      })
      return
    }

    if (payload.uploads && typeof payload.uploads === 'object') {
      for (const [url, dataUrl] of Object.entries(payload.uploads)) {
        if (typeof dataUrl === 'string') {
          writeUploadFromDataUrl(url, dataUrl)
        }
      }
    }

    const fallback = createDefaultState()
    const restored: PortfolioState = {
      ...fallback,
      ...payload,
      brand: { ...fallback.brand, ...payload.brand },
      about: { ...fallback.about, ...payload.about },
      equipment: Array.isArray(payload.equipment)
        ? payload.equipment
        : extractEquipmentFromPhotos(payload.photos),
      settings: { ...fallback.settings, ...payload.settings, storageDriver: 'mysql' },
      analytics: { ...fallback.analytics, ...payload.analytics },
    }
    await seedFullState(conn, restored, {
      overwrite: true,
      preserveExistingUsers: true,
    })
    await addActivityLog(
      conn,
      req.adminUser!.name,
      `Khôi phục dữ liệu từ bản sao lưu (${restored.photos.length} tác phẩm)`,
      'system'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({
      ok: true,
      message: `Đã khôi phục thành công ${restored.photos.length} tác phẩm vào MySQL.`,
      state,
    })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post('/api/admin/clear-mockdata', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const {
      removeSamplePhotos = true,
      resetAnalytics = true,
      removeDemoUsers = true,
      clearActivityLogs = true,
      clearSamplePortrait = false,
    } = (req.body ?? {}) as {
      removeSamplePhotos?: boolean
      resetAnalytics?: boolean
      removeDemoUsers?: boolean
      clearActivityLogs?: boolean
      clearSamplePortrait?: boolean
    }

    const summary: string[] = []

    if (removeSamplePhotos) {
      const sampleIds = [
        'p-01', 'p-02', 'p-03', 'p-04',
        's-01', 's-02', 's-03', 's-04',
        'b-01', 'b-02', 'b-03', 'b-04',
      ]
      const placeholders = sampleIds.map(() => '?').join(', ')
      const [result] = await conn.query(
        `DELETE FROM photos WHERE src LIKE '/photos/%' OR id IN (${placeholders})`,
        sampleIds
      )
      const affected = (result as { affectedRows?: number }).affectedRows ?? 0
      summary.push(`${affected} ảnh mẫu`)
    }

    if (resetAnalytics) {
      const today = getTodayDateStr()
      await conn.query(
        `UPDATE analytics_meta
         SET total_visits = 0, total_photo_views = 0, lang_vi = 0, lang_en = 0
         WHERE id = 1`
      )
      await conn.query('DELETE FROM analytics_daily')
      await conn.query(
        `INSERT INTO analytics_daily (date_key, label, visits, photo_views)
         VALUES (?, ?, 0, 0)`,
        [today.date, today.label]
      )
      await conn.query('UPDATE photos SET views_count = 0')
      summary.push('số liệu thống kê giả lập')
    }

    if (removeDemoUsers) {
      const [demoRows] = await conn.query<RowDataPacket[]>(
        `SELECT id FROM admin_users
         WHERE (id = 'u-editor' OR LOWER(email) = 'editor@quanganh.photo')
           AND id <> ?`,
        [req.adminUser!.id]
      )
      if (demoRows.length > 0) {
        const demoIds = demoRows.map((r) => String(r.id))
        const ph = demoIds.map(() => '?').join(', ')
        await conn.query(`DELETE FROM admin_sessions WHERE user_id IN (${ph})`, demoIds)
        await conn.query(`DELETE FROM admin_users WHERE id IN (${ph})`, demoIds)
        summary.push(`${demoIds.length} tài khoản demo`)
      }
    }

    if (clearSamplePortrait) {
      const [portraitRes] = await conn.query(
        `UPDATE about_config SET portrait_src = '' WHERE id = 1 AND portrait_src LIKE '/photos/%'`
      )
      const affected = (portraitRes as { affectedRows?: number }).affectedRows ?? 0
      if (affected > 0) summary.push('ảnh chân dung mẫu')
    }

    if (clearActivityLogs) {
      await conn.query('DELETE FROM activity_logs')
    }

    const detail =
      summary.length > 0
        ? `Đã xóa dữ liệu mẫu: ${summary.join(', ')}`
        : 'Đã dọn dữ liệu mẫu sẵn sàng triển khai'

    await addActivityLog(conn, req.adminUser!.name, detail, 'system')
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, message: detail, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

app.post('/api/admin/reset', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const conn = await ensureDb()
    const fresh = createDefaultState()
    await seedFullState(conn, fresh, {
      overwrite: true,
      preserveExistingUsers: true,
    })
    await addActivityLog(
      conn,
      req.adminUser!.name,
      'Khôi phục dữ liệu MySQL về mặc định ban đầu',
      'system'
    )
    const state = await loadFullPortfolioState(conn, true)
    res.json({ ok: true, state })
  } catch (err) {
    sendDbError(res, err)
  }
})

// Dynamic /favicon.ico endpoint serving the currently configured uploaded favicon
app.get('/favicon.ico', async (_req, res) => {
  try {
    const state = await getCachedPublicState()
    const faviconSrc = (state.brand.faviconSrc || '').trim()
    const filePath = resolveUploadedFilePath(faviconSrc)
    if (filePath && fs.existsSync(filePath)) {
      res.setHeader('Cache-Control', 'no-cache')
      res.sendFile(filePath)
      return
    }
  } catch {
    // ignore DB errors for favicon probe
  }
  res.status(204).end()
})

// ============================================================================
// Production Static Frontend Serving (when dist/ is built)
// ============================================================================
const distDir = path.resolve(process.cwd(), 'dist')
const distIndexPath = path.join(distDir, 'index.html')
if (fs.existsSync(distIndexPath)) {
  const rawDistIndexHtml = fs.readFileSync(distIndexPath, 'utf8')
  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        const rel = path.relative(distDir, filePath).replace(/\\/g, '/')
        if (rel.startsWith('assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        } else if (rel.startsWith('photos/')) {
          res.setHeader('Cache-Control', 'public, max-age=604800')
        }
      },
    })
  )
  app.get(/^\/(?!api\/|uploads\/).*/, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
    res.type('html')
    try {
      const state = await getCachedPublicState()
      const langCookie = parseLangCookie(req.headers.cookie)
      const html = injectPortfolioHtml(
        rawDistIndexHtml,
        state,
        req.path,
        langCookie
      )
      res.send(html)
    } catch {
      res.send(rawDistIndexHtml)
    }
  })
}

// Start server & attempt initial MySQL bootstrap
app.listen(PORT, () => {
  const cfg = getDbConfig()
  console.log(`[API] Studio CMS Server running at http://127.0.0.1:${PORT}`)
  console.log(`[API] Persistent uploads dir: ${uploadRoot} (served at /uploads)`)
  void ensureDb()
    .then(() => {
      console.log(
        `[MySQL] Connected & schema ready: ${cfg.database} @ ${cfg.host}:${cfg.port}`
      )
    })
    .catch((err) => {
      console.warn(
        `[MySQL] Chưa kết nối được tới MySQL (${cfg.host}:${cfg.port}/${cfg.database}): ${err instanceof Error ? err.message : err}`
      )
      console.warn(
        '[MySQL] Hãy bật dịch vụ MySQL và kiểm tra cấu hình trong file .env — API sẽ tự động kết nối lại.'
      )
    })
})
