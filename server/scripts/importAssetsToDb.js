/* eslint-env node */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pool from '../database.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const DEFAULT_ASSETS_DIR = path.join(ROOT_DIR, 'assets');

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
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

const SUPPORTED_EXTS = new Set(Object.keys(MIME_BY_EXT));
const ASSET_CHUNK_BYTES = 4 * 1024 * 1024;

const walkAssetFiles = (dir, rootDir) => {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkAssetFiles(fullPath, rootDir));
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (!SUPPORTED_EXTS.has(ext)) continue;

    const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
    const storagePath = `assets/${relPath}`;
    results.push({
      fullPath,
      storagePath,
      normalizedPath: storagePath.toLowerCase(),
      fileName: entry.name,
      mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
    });
  }
  return results;
};

const upsertAssetRow = async (conn, file) => {
  const buffer = fs.readFileSync(file.fullPath);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const firstChunk = buffer.subarray(0, ASSET_CHUNK_BYTES);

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
      firstChunk,
    ],
  );

  for (let offset = ASSET_CHUNK_BYTES; offset < buffer.length; offset += ASSET_CHUNK_BYTES) {
    const nextChunk = buffer.subarray(offset, offset + ASSET_CHUNK_BYTES);
    await conn.query(
      'UPDATE media_assets SET data = CONCAT(data, ?) WHERE storage_path = ?',
      [nextChunk, file.storagePath],
    );
  }

  return buffer.length;
};

const run = async () => {
  const assetsDir = process.argv[2] || DEFAULT_ASSETS_DIR;
  if (!fs.existsSync(assetsDir)) {
    throw new Error(`Assets directory not found: ${assetsDir}`);
  }

  const files = walkAssetFiles(assetsDir, assetsDir);
  console.log(`Found ${files.length} asset files in ${assetsDir}`);

  const conn = await pool.getConnection();
  try {
    let imported = 0;
    let totalBytes = 0;

    for (const file of files) {
      totalBytes += await upsertAssetRow(conn, file);
      imported += 1;
    }

    console.log(
      'Assets import complete:',
      JSON.stringify({
        imported,
        totalMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      }, null, 2),
    );
  } finally {
    conn.release();
    await pool.end();
  }
};

run().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
