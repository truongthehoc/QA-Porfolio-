-- ============================================================================
-- QA Photography Portfolio — MySQL 8 / MariaDB Schema
-- (Server tự động khởi tạo database & các bảng này khi chạy lần đầu)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `qa_portfolio`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `qa_portfolio`;

CREATE TABLE IF NOT EXISTS `brand_config` (
  `id` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `monogram` VARCHAR(16) NOT NULL DEFAULT 'QA',
  `favicon_src` VARCHAR(512) NOT NULL DEFAULT '',
  `page_title_vi` VARCHAR(255) NOT NULL DEFAULT '',
  `page_title_en` VARCHAR(255) NOT NULL DEFAULT '',
  `tagline_vi` TEXT NOT NULL,
  `tagline_en` TEXT NOT NULL,
  `location_vi` VARCHAR(255) NOT NULL DEFAULT '',
  `location_en` VARCHAR(255) NOT NULL DEFAULT '',
  `email` VARCHAR(180) NOT NULL DEFAULT '',
  `phone` VARCHAR(60) NOT NULL DEFAULT '',
  `instagram` VARCHAR(255) NOT NULL DEFAULT '',
  `instagram_handle` VARCHAR(120) NOT NULL DEFAULT '',
  `facebook` VARCHAR(255) NOT NULL DEFAULT '',
  `copyright_year` VARCHAR(16) NOT NULL DEFAULT '2026',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `about_config` (
  `id` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  `eyebrow_vi` VARCHAR(120) NOT NULL DEFAULT '',
  `eyebrow_en` VARCHAR(120) NOT NULL DEFAULT '',
  `heading_lead_vi` VARCHAR(255) NOT NULL DEFAULT '',
  `heading_lead_en` VARCHAR(255) NOT NULL DEFAULT '',
  `heading_accent_vi` VARCHAR(120) NOT NULL DEFAULT '',
  `heading_accent_en` VARCHAR(120) NOT NULL DEFAULT '',
  `portrait_src` VARCHAR(512) NOT NULL DEFAULT '',
  `paragraphs_vi` LONGTEXT NOT NULL,
  `paragraphs_en` LONGTEXT NOT NULL,
  `stats_json` LONGTEXT NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `system_settings` (
  `id` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  `default_language` VARCHAR(8) NOT NULL DEFAULT 'vi',
  `banner_interval_ms` INT UNSIGNED NOT NULL DEFAULT 5600,
  `enable_autonomous_motion` TINYINT(1) NOT NULL DEFAULT 1,
  `track_analytics` TINYINT(1) NOT NULL DEFAULT 1,
  `image_quality_preset` VARCHAR(32) NOT NULL DEFAULT 'balanced',
  `last_backup_at` DATETIME NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `short_label_vi` VARCHAR(160) NOT NULL,
  `short_label_en` VARCHAR(160) NOT NULL,
  `description_vi` TEXT NOT NULL,
  `description_en` TEXT NOT NULL,
  `visible` TINYINT(1) NOT NULL DEFAULT 1,
  `is_system` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `equipment` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `type` VARCHAR(16) NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  INDEX `idx_equipment_type` (`type`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `photos` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `title_vi` VARCHAR(255) NOT NULL,
  `title_en` VARCHAR(255) NOT NULL,
  `category_id` VARCHAR(64) NOT NULL,
  `src` VARCHAR(512) NOT NULL,
  `thumb_src` VARCHAR(512) NULL,
  `blur_data_url` MEDIUMTEXT NULL,
  `image_meta_json` TEXT NULL,
  `aspect` VARCHAR(24) NOT NULL DEFAULT 'portrait',
  `year` VARCHAR(16) NOT NULL DEFAULT '2026',
  `location_vi` VARCHAR(255) NOT NULL DEFAULT '',
  `location_en` VARCHAR(255) NOT NULL DEFAULT '',
  `camera` VARCHAR(160) NOT NULL DEFAULT '',
  `lens` VARCHAR(160) NOT NULL DEFAULT '',
  `settings` VARCHAR(160) NOT NULL DEFAULT '',
  `story_vi` TEXT NOT NULL,
  `story_en` TEXT NOT NULL,
  `featured_in_hero` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0,
  `views_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_photos_sort` (`sort_order`),
  INDEX `idx_photos_category` (`category_id`),
  INDEX `idx_photos_hero` (`featured_in_hero`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_users` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `email` VARCHAR(180) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` VARCHAR(24) NOT NULL DEFAULT 'editor',
  `status` VARCHAR(24) NOT NULL DEFAULT 'active',
  `last_login` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_sessions` (
  `token` VARCHAR(128) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_sessions_user` (`user_id`),
  INDEX `idx_sessions_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `analytics_meta` (
  `id` TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  `total_visits` INT UNSIGNED NOT NULL DEFAULT 0,
  `total_photo_views` INT UNSIGNED NOT NULL DEFAULT 0,
  `lang_vi` INT UNSIGNED NOT NULL DEFAULT 0,
  `lang_en` INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `analytics_daily` (
  `date_key` VARCHAR(10) NOT NULL PRIMARY KEY,
  `label` VARCHAR(16) NOT NULL,
  `visits` INT UNSIGNED NOT NULL DEFAULT 0,
  `photo_views` INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `timestamp` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actor` VARCHAR(160) NOT NULL,
  `action` VARCHAR(512) NOT NULL,
  `section` VARCHAR(32) NOT NULL DEFAULT 'system',
  INDEX `idx_logs_time` (`timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
