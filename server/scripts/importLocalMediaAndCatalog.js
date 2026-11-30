/* eslint-env node */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import pool from '../database.js';

dotenv.config();

const DEFAULT_MEDIA_DIR = 'C:\\Users\\Ahmed\\Downloads\\workout';

const MIME_BY_EXT = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const SUPPORTED_EXTS = new Set(Object.keys(MIME_BY_EXT));

const walkMediaFiles = (dir, rootDir) => {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMediaFiles(fullPath, rootDir));
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (!SUPPORTED_EXTS.has(ext)) continue;

    const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
    results.push({
      fullPath,
      storagePath: relPath,
      normalizedPath: relPath.toLowerCase(),
      fileName: entry.name,
      mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
    });
  }
  return results;
};

const importMediaFiles = async (conn, sourceDir) => {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Media directory not found: ${sourceDir}`);
  }

  const files = walkMediaFiles(sourceDir, sourceDir);
  console.log(`Found ${files.length} media files in ${sourceDir}`);

  let insertedOrUpdated = 0;
  let totalBytes = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const buffer = fs.readFileSync(file.fullPath);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    await conn.query(
      `INSERT INTO media_assets (storage_path, normalized_path, file_name, mime_type, byte_size, sha256, data)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         normalized_path = VALUES(normalized_path),
         file_name = VALUES(file_name),
         mime_type = VALUES(mime_type),
         byte_size = VALUES(byte_size),
         sha256 = VALUES(sha256),
         data = VALUES(data)`,
      [
        file.storagePath,
        file.normalizedPath,
        file.fileName,
        file.mimeType,
        buffer.length,
        sha256,
        buffer,
      ],
    );

    insertedOrUpdated += 1;
    totalBytes += buffer.length;
    if (insertedOrUpdated % 100 === 0 || insertedOrUpdated === files.length) {
      console.log(`Imported media ${insertedOrUpdated}/${files.length} (${(totalBytes / (1024 * 1024)).toFixed(1)} MB)`);
    }
  }

  const [missingRows] = await conn.query(
    `SELECT cem.id, cem.storage_path
     FROM catalog_exercise_media cem
     LEFT JOIN media_assets ma
       ON ma.normalized_path = LOWER(cem.storage_path)
     WHERE cem.is_active = 1
       AND ma.id IS NULL`,
  );

  return { fileCount: files.length, totalBytes, unmatchedMediaPaths: missingRows };
};

const run = async () => {
  const sourceDir = process.argv[2] || process.env.LOCAL_MEDIA_IMPORT_DIR || DEFAULT_MEDIA_DIR;
  const conn = await pool.getConnection();
  try {
    const mediaResult = await importMediaFiles(conn, sourceDir);
    console.log('Local media import complete:', JSON.stringify(mediaResult, null, 2));
  } finally {
    conn.release();
    await pool.end();
  }
};

run().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
