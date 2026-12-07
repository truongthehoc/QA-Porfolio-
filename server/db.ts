import crypto from 'node:crypto'
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise'
import {
  createDefaultState,
  createEmptyState,
  extractEquipmentFromPhotos,
} from '../src/services/portfolioStore'
import type {
  AboutConfig,
  ActivityLog,
  AdminRole,
  AdminUser,
  BrandConfig,
  CategoryItem,
  EquipmentItem,
  EquipmentType,
  PortfolioState,
  SystemSettings,
} from '../src/types/cms'
import type { PhotoAspect, PhotoItem } from '../src/data/portfolio'

export interface DbConnectionInfo {
  host: string
  port: number
  user: string
  database: string
}

export function getDbConfig(): DbConnectionInfo & { password: string } {
  return {
    host: process.env.DB_HOST?.trim() || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER?.trim() || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME?.trim() || 'qa_portfolio',
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt:${salt}:${derived}`
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored.startsWith('scrypt:')) {
    return password === stored
  }
  const parts = stored.split(':')
  if (parts.length !== 3) return false
  const [, salt, hexHash] = parts
  const derived = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(hexHash, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

export function toMysqlDateTime(iso?: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString().slice(0, 19).replace('T', ' ')
}

function fromMysqlDateTime(val: unknown): string {
  if (!val) return ''
  if (val instanceof Date) return val.toISOString()
  const str = String(val)
  const parsed = new Date(str.includes('T') ? str : `${str.replace(' ', 'T')}Z`)
  return Number.isNaN(parsed.getTime()) ? str : parsed.toISOString()
}

let pool: Pool | null = null
let schemaReady = false
let lastDbError: string | null = null

export function getLastDbError(): string | null {
  return lastDbError
}

export function isDbReady(): boolean {
  return schemaReady && pool !== null
}

async function createTables(conn: Pool): Promise<void> {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`brand_config\` (
      \`id\` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      \`name\` VARCHAR(160) NOT NULL,
      \`monogram\` VARCHAR(16) NOT NULL DEFAULT 'QA',
      \`favicon_src\` VARCHAR(512) NOT NULL DEFAULT '',
      \`page_title_vi\` VARCHAR(255) NOT NULL DEFAULT '',
      \`page_title_en\` VARCHAR(255) NOT NULL DEFAULT '',
      \`tagline_vi\` TEXT NOT NULL,
      \`tagline_en\` TEXT NOT NULL,
      \`location_vi\` VARCHAR(255) NOT NULL DEFAULT '',
      \`location_en\` VARCHAR(255) NOT NULL DEFAULT '',
      \`email\` VARCHAR(180) NOT NULL DEFAULT '',
      \`phone\` VARCHAR(60) NOT NULL DEFAULT '',
      \`instagram\` VARCHAR(255) NOT NULL DEFAULT '',
      \`instagram_handle\` VARCHAR(120) NOT NULL DEFAULT '',
      \`facebook\` VARCHAR(255) NOT NULL DEFAULT '',
      \`copyright_year\` VARCHAR(16) NOT NULL DEFAULT '2026',
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`about_config\` (
      \`id\` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      \`eyebrow_vi\` VARCHAR(120) NOT NULL DEFAULT '',
      \`eyebrow_en\` VARCHAR(120) NOT NULL DEFAULT '',
      \`heading_lead_vi\` VARCHAR(255) NOT NULL DEFAULT '',
      \`heading_lead_en\` VARCHAR(255) NOT NULL DEFAULT '',
      \`heading_accent_vi\` VARCHAR(120) NOT NULL DEFAULT '',
      \`heading_accent_en\` VARCHAR(120) NOT NULL DEFAULT '',
      \`portrait_src\` VARCHAR(512) NOT NULL DEFAULT '',
      \`paragraphs_vi\` LONGTEXT NOT NULL,
      \`paragraphs_en\` LONGTEXT NOT NULL,
      \`stats_json\` LONGTEXT NOT NULL,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`system_settings\` (
      \`id\` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      \`default_language\` VARCHAR(8) NOT NULL DEFAULT 'vi',
      \`banner_interval_ms\` INT UNSIGNED NOT NULL DEFAULT 5600,
      \`enable_autonomous_motion\` TINYINT(1) NOT NULL DEFAULT 1,
      \`track_analytics\` TINYINT(1) NOT NULL DEFAULT 1,
      \`image_quality_preset\` VARCHAR(32) NOT NULL DEFAULT 'balanced',
      \`last_backup_at\` DATETIME NULL,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`categories\` (
      \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,
      \`short_label_vi\` VARCHAR(160) NOT NULL,
      \`short_label_en\` VARCHAR(160) NOT NULL,
      \`description_vi\` TEXT NOT NULL,
      \`description_en\` TEXT NOT NULL,
      \`visible\` TINYINT(1) NOT NULL DEFAULT 1,
      \`is_system\` TINYINT(1) NOT NULL DEFAULT 0,
      \`sort_order\` INT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`photos\` (
      \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,
      \`title_vi\` VARCHAR(255) NOT NULL,
      \`title_en\` VARCHAR(255) NOT NULL,
      \`category_id\` VARCHAR(64) NOT NULL,
      \`src\` VARCHAR(512) NOT NULL,
      \`thumb_src\` VARCHAR(512) NULL,
      \`blur_data_url\` MEDIUMTEXT NULL,
      \`image_meta_json\` TEXT NULL,
      \`aspect\` VARCHAR(24) NOT NULL DEFAULT 'portrait',
      \`year\` VARCHAR(16) NOT NULL DEFAULT '2026',
      \`location_vi\` VARCHAR(255) NOT NULL DEFAULT '',
      \`location_en\` VARCHAR(255) NOT NULL DEFAULT '',
      \`camera\` VARCHAR(160) NOT NULL DEFAULT '',
      \`lens\` VARCHAR(160) NOT NULL DEFAULT '',
      \`settings\` VARCHAR(160) NOT NULL DEFAULT '',
      \`story_vi\` TEXT NOT NULL,
      \`story_en\` TEXT NOT NULL,
      \`featured_in_hero\` TINYINT(1) NOT NULL DEFAULT 0,
      \`sort_order\` INT NOT NULL DEFAULT 0,
      \`views_count\` INT UNSIGNED NOT NULL DEFAULT 0,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX \`idx_photos_sort\` (\`sort_order\`),
      INDEX \`idx_photos_category\` (\`category_id\`),
      INDEX \`idx_photos_hero\` (\`featured_in_hero\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`admin_users\` (
      \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,
      \`name\` VARCHAR(160) NOT NULL,
      \`email\` VARCHAR(180) NOT NULL UNIQUE,
      \`password_hash\` VARCHAR(255) NOT NULL,
      \`role\` VARCHAR(24) NOT NULL DEFAULT 'editor',
      \`status\` VARCHAR(24) NOT NULL DEFAULT 'active',
      \`last_login\` DATETIME NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`admin_sessions\` (
      \`token\` VARCHAR(128) NOT NULL PRIMARY KEY,
      \`user_id\` VARCHAR(64) NOT NULL,
      \`expires_at\` DATETIME NOT NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX \`idx_sessions_user\` (\`user_id\`),
      INDEX \`idx_sessions_expires\` (\`expires_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`analytics_meta\` (
      \`id\` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      \`total_visits\` INT UNSIGNED NOT NULL DEFAULT 0,
      \`total_photo_views\` INT UNSIGNED NOT NULL DEFAULT 0,
      \`lang_vi\` INT UNSIGNED NOT NULL DEFAULT 0,
      \`lang_en\` INT UNSIGNED NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`analytics_daily\` (
      \`date_key\` VARCHAR(10) NOT NULL PRIMARY KEY,
      \`label\` VARCHAR(16) NOT NULL,
      \`visits\` INT UNSIGNED NOT NULL DEFAULT 0,
      \`photo_views\` INT UNSIGNED NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`activity_logs\` (
      \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,
      \`timestamp\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`actor\` VARCHAR(160) NOT NULL,
      \`action\` VARCHAR(512) NOT NULL,
      \`section\` VARCHAR(32) NOT NULL DEFAULT 'system',
      INDEX \`idx_logs_time\` (\`timestamp\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  // Check if equipment table already exists before creating (for one-time migration on existing DBs)
  const [equipTableRows] = await conn.query<RowDataPacket[]>(
    `SELECT TABLE_NAME
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'equipment'`
  )
  const equipmentTableExisted = equipTableRows.length > 0

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`equipment\` (
      \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,
      \`type\` VARCHAR(16) NOT NULL,
      \`name\` VARCHAR(160) NOT NULL,
      \`sort_order\` INT NOT NULL DEFAULT 0,
      INDEX \`idx_equipment_type\` (\`type\`, \`sort_order\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  // Safe idempotent migration for existing databases missing brand_config.favicon_src
  const [faviconColRows] = await conn.query<RowDataPacket[]>(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'brand_config'
       AND COLUMN_NAME = 'favicon_src'`
  )
  if (faviconColRows.length === 0) {
    await conn.query(
      "ALTER TABLE `brand_config` ADD COLUMN `favicon_src` VARCHAR(512) NOT NULL DEFAULT '' AFTER `monogram`"
    )
  }

  // One-time migration: populate equipment catalog from existing photos when upgrading an existing DB
  if (!equipmentTableExisted) {
    const [existingPhotoGear] = await conn.query<RowDataPacket[]>(
      'SELECT camera, lens FROM photos ORDER BY sort_order ASC, created_at DESC'
    )
    if (existingPhotoGear.length > 0) {
      const migrated = extractEquipmentFromPhotos(
        existingPhotoGear.map((r) => ({
          camera: String(r.camera ?? ''),
          lens: String(r.lens ?? ''),
        }))
      )
      for (let i = 0; i < migrated.length; i++) {
        const eq = migrated[i]
        await conn.query(
          'INSERT IGNORE INTO equipment (id, type, name, sort_order) VALUES (?, ?, ?, ?)',
          [eq.id, eq.type, eq.name, i]
        )
      }
    }
  }
}

export async function seedFullState(
  conn: Pool,
  seed: PortfolioState,
  options?: { overwrite?: boolean; preserveExistingUsers?: boolean }
): Promise<void> {
  const overwrite = options?.overwrite ?? false

  // If the database was already initialized (brand_config exists) and this is a
  // normal server startup (not an explicit reset/restore), NEVER re-seed mock data!
  if (!overwrite) {
    const [existingBrand] = await conn.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM brand_config'
    )
    if (Number(existingBrand[0]?.cnt ?? 0) > 0) {
      return
    }
  }

  if (overwrite) {
    await conn.query('DELETE FROM brand_config')
    await conn.query('DELETE FROM about_config')
    await conn.query('DELETE FROM system_settings')
    await conn.query('DELETE FROM categories')
    await conn.query('DELETE FROM equipment')
    await conn.query('DELETE FROM photos')
    await conn.query('DELETE FROM analytics_meta')
    await conn.query('DELETE FROM analytics_daily')
    await conn.query('DELETE FROM activity_logs')
    if (!options?.preserveExistingUsers) {
      await conn.query('DELETE FROM admin_users')
    }
  }

  const [brandRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM brand_config'
  )
  if (Number(brandRows[0]?.cnt ?? 0) === 0) {
    await conn.query(
      `INSERT INTO brand_config (
        id, name, monogram, favicon_src, page_title_vi, page_title_en,
        tagline_vi, tagline_en, location_vi, location_en,
        email, phone, instagram, instagram_handle, facebook, copyright_year
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        seed.brand.name,
        seed.brand.monogram,
        seed.brand.faviconSrc ?? '',
        seed.brand.pageTitle.vi,
        seed.brand.pageTitle.en,
        seed.brand.tagline.vi,
        seed.brand.tagline.en,
        seed.brand.location.vi,
        seed.brand.location.en,
        seed.brand.email,
        seed.brand.phone,
        seed.brand.instagram,
        seed.brand.instagramHandle,
        seed.brand.facebook,
        seed.brand.copyrightYear,
      ]
    )
  }

  const [aboutRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM about_config'
  )
  if (Number(aboutRows[0]?.cnt ?? 0) === 0) {
    await conn.query(
      `INSERT INTO about_config (
        id, eyebrow_vi, eyebrow_en, heading_lead_vi, heading_lead_en,
        heading_accent_vi, heading_accent_en, portrait_src,
        paragraphs_vi, paragraphs_en, stats_json
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        seed.about.eyebrow.vi,
        seed.about.eyebrow.en,
        seed.about.headingLead.vi,
        seed.about.headingLead.en,
        seed.about.headingAccent.vi,
        seed.about.headingAccent.en,
        seed.about.portraitSrc,
        JSON.stringify(seed.about.paragraphs.vi),
        JSON.stringify(seed.about.paragraphs.en),
        JSON.stringify(seed.about.stats),
      ]
    )
  }

  const [settingsRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM system_settings'
  )
  if (Number(settingsRows[0]?.cnt ?? 0) === 0) {
    await conn.query(
      `INSERT INTO system_settings (
        id, default_language, banner_interval_ms, enable_autonomous_motion,
        track_analytics, image_quality_preset, last_backup_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?)`,
      [
        seed.settings.defaultLanguage,
        seed.settings.bannerIntervalMs,
        seed.settings.enableAutonomousMotion ? 1 : 0,
        seed.settings.trackAnalytics ? 1 : 0,
        seed.settings.imageQualityPreset,
        toMysqlDateTime(seed.settings.lastBackupAt),
      ]
    )
  }

  const [catRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM categories'
  )
  if (Number(catRows[0]?.cnt ?? 0) === 0) {
    for (let i = 0; i < seed.categories.length; i++) {
      const c = seed.categories[i]
      await conn.query(
        `INSERT INTO categories (
          id, short_label_vi, short_label_en, description_vi, description_en,
          visible, is_system, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          c.shortLabel.vi,
          c.shortLabel.en,
          c.description.vi,
          c.description.en,
          c.visible ? 1 : 0,
          c.isSystem ? 1 : 0,
          i,
        ]
      )
    }
  }

  const [equipRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM equipment'
  )
  if (Number(equipRows[0]?.cnt ?? 0) === 0) {
    const seedEquipment =
      Array.isArray(seed.equipment) && seed.equipment.length > 0
        ? seed.equipment
        : extractEquipmentFromPhotos(seed.photos)
    for (let i = 0; i < seedEquipment.length; i++) {
      const eq = seedEquipment[i]
      await conn.query(
        'INSERT INTO equipment (id, type, name, sort_order) VALUES (?, ?, ?, ?)',
        [eq.id, eq.type, eq.name, i]
      )
    }
  }

  const [photoRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM photos'
  )
  if (Number(photoRows[0]?.cnt ?? 0) === 0) {
    for (let i = 0; i < seed.photos.length; i++) {
      const p = seed.photos[i]
      const views = seed.analytics.photoViewsById[p.id] ?? 0
      await conn.query(
        `INSERT INTO photos (
          id, title_vi, title_en, category_id, src, thumb_src, blur_data_url,
          image_meta_json, aspect, year, location_vi, location_en,
          camera, lens, settings, story_vi, story_en, featured_in_hero,
          sort_order, views_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id,
          p.title.vi,
          p.title.en,
          p.category,
          p.src,
          p.thumbSrc ?? null,
          p.blurDataUrl ?? null,
          p.imageMeta ? JSON.stringify(p.imageMeta) : null,
          p.aspect,
          p.year,
          p.location.vi,
          p.location.en,
          p.camera,
          p.lens,
          p.settings,
          p.story.vi,
          p.story.en,
          p.featuredInHero ? 1 : 0,
          i,
          views,
        ]
      )
    }
  }

  const [userRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM admin_users'
  )
  if (Number(userRows[0]?.cnt ?? 0) === 0) {
    for (const u of seed.users) {
      const passHash = u.password.startsWith('scrypt:')
        ? u.password
        : hashPassword(u.password || 'admin123')
      await conn.query(
        `INSERT INTO admin_users (
          id, name, email, password_hash, role, status, last_login, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          u.id,
          u.name,
          u.email.toLowerCase(),
          passHash,
          u.role,
          u.status,
          toMysqlDateTime(u.lastLogin),
          toMysqlDateTime(u.createdAt) ?? toMysqlDateTime(new Date().toISOString()),
        ]
      )
    }
  }

  const [metaRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM analytics_meta'
  )
  if (Number(metaRows[0]?.cnt ?? 0) === 0) {
    await conn.query(
      `INSERT INTO analytics_meta (id, total_visits, total_photo_views, lang_vi, lang_en)
       VALUES (1, ?, ?, ?, ?)`,
      [
        seed.analytics.totalVisits,
        seed.analytics.totalPhotoViews,
        seed.analytics.langBreakdown.vi,
        seed.analytics.langBreakdown.en,
      ]
    )
  }

  const [dailyRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM analytics_daily'
  )
  if (Number(dailyRows[0]?.cnt ?? 0) === 0) {
    for (const d of seed.analytics.daily) {
      await conn.query(
        `INSERT INTO analytics_daily (date_key, label, visits, photo_views)
         VALUES (?, ?, ?, ?)`,
        [d.date, d.label, d.visits, d.photoViews]
      )
    }
  }

  const [logRows] = await conn.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM activity_logs'
  )
  if (Number(logRows[0]?.cnt ?? 0) === 0) {
    for (const log of seed.activityLogs.slice(0, 40)) {
      await conn.query(
        `INSERT INTO activity_logs (id, timestamp, actor, action, section)
         VALUES (?, ?, ?, ?, ?)`,
        [
          log.id,
          toMysqlDateTime(log.timestamp) ?? toMysqlDateTime(new Date().toISOString()),
          log.actor,
          log.action,
          log.section,
        ]
      )
    }
  }
}

export async function ensureDb(): Promise<Pool> {
  if (pool && schemaReady) {
    return pool
  }

  const cfg = getDbConfig()
  try {
    // 1. Ensure database exists
    const bootstrap = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      connectTimeout: 5000,
    })
    try {
      await bootstrap.query(
        `CREATE DATABASE IF NOT EXISTS \`${cfg.database.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      )
    } finally {
      await bootstrap.end()
    }

    // 2. Create pool for database
    if (!pool) {
      pool = mysql.createPool({
        host: cfg.host,
        port: cfg.port,
        user: cfg.user,
        password: cfg.password,
        database: cfg.database,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
      })
    }

    // 3. Create tables & seed defaults if empty
    await createTables(pool)
    await seedFullState(pool, createDefaultState())

    schemaReady = true
    lastDbError = null
    return pool
  } catch (err) {
    schemaReady = false
    lastDbError =
      err instanceof Error ? err.message : 'Không thể kết nối tới máy chủ MySQL.'
    throw err
  }
}

export async function addActivityLog(
  conn: Pool,
  actor: string,
  action: string,
  section: ActivityLog['section']
): Promise<void> {
  const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  await conn.query(
    `INSERT INTO activity_logs (id, timestamp, actor, action, section)
     VALUES (?, NOW(), ?, ?, ?)`,
    [id, actor, action, section]
  )
}

export async function loadFullPortfolioState(
  conn: Pool,
  includeUsers = false
): Promise<PortfolioState> {
  const empty = createEmptyState()

  const [[brandRow]] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM brand_config WHERE id = 1'
  )
  const [[aboutRow]] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM about_config WHERE id = 1'
  )
  const [[settingsRow]] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM system_settings WHERE id = 1'
  )
  const [catRows] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM categories ORDER BY sort_order ASC, id ASC'
  )
  const [equipRows] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM equipment ORDER BY sort_order ASC, id ASC'
  )
  const [photoRows] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM photos ORDER BY sort_order ASC, created_at DESC'
  )
  const [[metaRow]] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM analytics_meta WHERE id = 1'
  )
  const [dailyRows] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM analytics_daily ORDER BY date_key ASC LIMIT 14'
  )
  const [logRows] = await conn.query<RowDataPacket[]>(
    'SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 40'
  )

  let users: AdminUser[] = []
  if (includeUsers) {
    const [userRows] = await conn.query<RowDataPacket[]>(
      'SELECT id, name, email, role, status, last_login, created_at FROM admin_users ORDER BY created_at ASC'
    )
    users = userRows.map((u) => ({
      id: String(u.id),
      name: String(u.name),
      email: String(u.email),
      password: '',
      role: u.role as AdminRole,
      status: u.status === 'inactive' ? 'inactive' : 'active',
      lastLogin: fromMysqlDateTime(u.last_login),
      createdAt: fromMysqlDateTime(u.created_at),
    }))
  }

  const brand: BrandConfig = brandRow
    ? {
        name: String(brandRow.name),
        monogram: String(brandRow.monogram),
        faviconSrc: String(brandRow.favicon_src ?? ''),
        pageTitle: {
          vi: String(brandRow.page_title_vi),
          en: String(brandRow.page_title_en),
        },
        tagline: {
          vi: String(brandRow.tagline_vi),
          en: String(brandRow.tagline_en),
        },
        location: {
          vi: String(brandRow.location_vi),
          en: String(brandRow.location_en),
        },
        email: String(brandRow.email),
        phone: String(brandRow.phone),
        instagram: String(brandRow.instagram),
        instagramHandle: String(brandRow.instagram_handle),
        facebook: String(brandRow.facebook),
        copyrightYear: String(brandRow.copyright_year),
      }
    : empty.brand

  const about: AboutConfig = aboutRow
    ? {
        eyebrow: {
          vi: String(aboutRow.eyebrow_vi),
          en: String(aboutRow.eyebrow_en),
        },
        headingLead: {
          vi: String(aboutRow.heading_lead_vi),
          en: String(aboutRow.heading_lead_en),
        },
        headingAccent: {
          vi: String(aboutRow.heading_accent_vi),
          en: String(aboutRow.heading_accent_en),
        },
        portraitSrc: String(aboutRow.portrait_src),
        paragraphs: {
          vi: JSON.parse(String(aboutRow.paragraphs_vi || '[]')),
          en: JSON.parse(String(aboutRow.paragraphs_en || '[]')),
        },
        stats: (JSON.parse(String(aboutRow.stats_json || '[]')) as AboutConfig['stats']).map(
          (s) => ({
            ...s,
            enabled: s.enabled !== false,
          })
        ),
      }
    : empty.about

  const settings: SystemSettings = settingsRow
    ? {
        defaultLanguage: settingsRow.default_language === 'en' ? 'en' : 'vi',
        bannerIntervalMs: Number(settingsRow.banner_interval_ms) || 5600,
        enableAutonomousMotion: Boolean(settingsRow.enable_autonomous_motion),
        trackAnalytics: Boolean(settingsRow.track_analytics),
        imageQualityPreset: (settingsRow.image_quality_preset || 'balanced') as SystemSettings['imageQualityPreset'],
        apiEndpoint: '',
        storageDriver: 'mysql',
        lastBackupAt: settingsRow.last_backup_at
          ? fromMysqlDateTime(settingsRow.last_backup_at)
          : null,
      }
    : empty.settings

  const categories: CategoryItem[] = catRows.map((c) => ({
    id: String(c.id),
    shortLabel: {
      vi: String(c.short_label_vi),
      en: String(c.short_label_en),
    },
    description: {
      vi: String(c.description_vi),
      en: String(c.description_en),
    },
    visible: Boolean(c.visible),
    isSystem: Boolean(c.is_system),
  }))

  const equipment: EquipmentItem[] = equipRows.map((e) => ({
    id: String(e.id),
    type: (e.type === 'lens' ? 'lens' : 'camera') as EquipmentType,
    name: String(e.name),
  }))

  const photoViewsById: Record<string, number> = {}
  const photos: PhotoItem[] = photoRows.map((p) => {
    const id = String(p.id)
    photoViewsById[id] = Number(p.views_count) || 0
    return {
      id,
      title: { vi: String(p.title_vi), en: String(p.title_en) },
      category: String(p.category_id),
      src: String(p.src),
      thumbSrc: p.thumb_src ? String(p.thumb_src) : undefined,
      blurDataUrl: p.blur_data_url ? String(p.blur_data_url) : undefined,
      imageMeta: p.image_meta_json ? JSON.parse(String(p.image_meta_json)) : undefined,
      aspect: (p.aspect || 'portrait') as PhotoAspect,
      year: String(p.year),
      location: { vi: String(p.location_vi), en: String(p.location_en) },
      camera: String(p.camera),
      lens: String(p.lens),
      settings: String(p.settings),
      story: { vi: String(p.story_vi), en: String(p.story_en) },
      featuredInHero: Boolean(p.featured_in_hero),
    }
  })

  const activityLogs: ActivityLog[] = logRows.map((l) => ({
    id: String(l.id),
    timestamp: fromMysqlDateTime(l.timestamp),
    actor: String(l.actor),
    action: String(l.action),
    section: l.section as ActivityLog['section'],
  }))

  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    brand,
    about,
    categories,
    equipment,
    photos,
    users,
    settings,
    analytics: {
      totalVisits: Number(metaRow?.total_visits ?? 0),
      totalPhotoViews: Number(metaRow?.total_photo_views ?? 0),
      langBreakdown: {
        vi: Number(metaRow?.lang_vi ?? 0),
        en: Number(metaRow?.lang_en ?? 0),
      },
      photoViewsById,
      daily: dailyRows.map((d) => ({
        date: String(d.date_key),
        label: String(d.label),
        visits: Number(d.visits) || 0,
        photoViews: Number(d.photo_views) || 0,
      })),
    },
    activityLogs,
  }
}
