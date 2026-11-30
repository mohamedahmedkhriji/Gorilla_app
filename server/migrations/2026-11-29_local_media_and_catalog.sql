-- Local MariaDB storage for workout media blobs and canonical exercise catalog tables
-- Replaces external Supabase storage & catalog dependencies without touching legacy exercises/exercise_catalog FKs.

CREATE TABLE IF NOT EXISTS media_assets (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  storage_path VARCHAR(512) NOT NULL,
  normalized_path VARCHAR(512) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  sha256 CHAR(64) NOT NULL,
  data LONGBLOB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_media_assets_storage_path (storage_path),
  KEY idx_media_assets_normalized_path (normalized_path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_exercises (
  id INT UNSIGNED PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NULL,
  description TEXT NULL,
  equipment VARCHAR(120) NULL,
  difficulty INT NULL,
  difficulty_level INT NULL,
  preparation TEXT NULL,
  execution TEXT NULL,
  mechanics VARCHAR(120) NULL,
  force_type VARCHAR(120) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_catalog_exercises_slug (slug),
  KEY idx_catalog_exercises_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_exercise_media (
  id INT UNSIGNED PRIMARY KEY,
  exercise_id INT UNSIGNED NOT NULL,
  media_type VARCHAR(32) NOT NULL DEFAULT 'video',
  audience VARCHAR(32) NOT NULL DEFAULT 'unisex',
  storage_bucket VARCHAR(120) NOT NULL DEFAULT 'local-db',
  storage_path VARCHAR(512) NOT NULL,
  access_level VARCHAR(32) NOT NULL DEFAULT 'free',
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  KEY idx_cem_exercise (exercise_id),
  KEY idx_cem_storage_path (storage_path),
  CONSTRAINT fk_cem_exercise
    FOREIGN KEY (exercise_id) REFERENCES catalog_exercises(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_muscle_categories (
  id INT UNSIGNED PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  KEY idx_cmc_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_exercise_categories (
  exercise_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (exercise_id, category_id),
  KEY idx_cec_category (category_id),
  CONSTRAINT fk_cec_exercise
    FOREIGN KEY (exercise_id) REFERENCES catalog_exercises(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cec_category
    FOREIGN KEY (category_id) REFERENCES catalog_muscle_categories(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_muscles (
  id INT UNSIGNED PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  muscle_group VARCHAR(120) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  KEY idx_cm_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_exercise_muscles (
  exercise_id INT UNSIGNED NOT NULL,
  muscle_id INT UNSIGNED NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'secondary',
  PRIMARY KEY (exercise_id, muscle_id, role),
  KEY idx_cemus_muscle (muscle_id),
  CONSTRAINT fk_cemus_exercise
    FOREIGN KEY (exercise_id) REFERENCES catalog_exercises(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cemus_muscle
    FOREIGN KEY (muscle_id) REFERENCES catalog_muscles(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
