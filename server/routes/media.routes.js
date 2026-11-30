import express from 'express';
import pool from '../database.js';

const router = express.Router();

const decodeStoragePath = (rawPath) => {
  const cleaned = String(rawPath || '')
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });

  if (!cleaned.length || cleaned.some((segment) => segment === '.' || segment === '..')) {
    return null;
  }

  return cleaned.join('/');
};

const parseRangeHeader = (rangeHeader, totalSize) => {
  const match = String(rangeHeader || '').match(/^bytes=(\d*)-(\d*)$/i);
  if (!match) return null;

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return null;

  let start;
  let end;

  if (!startStr) {
    const suffixLength = Number(endStr);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, totalSize - suffixLength);
    end = totalSize - 1;
  } else {
    start = Number(startStr);
    end = endStr ? Number(endStr) : totalSize - 1;
  }

  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= totalSize || end < start) {
    return { invalid: true };
  }

  return {
    invalid: false,
    start,
    end: Math.min(end, totalSize - 1),
  };
};

const handleMediaRequest = async (req, res) => {
  try {
    const storagePath = decodeStoragePath(req.params[0]);
    if (!storagePath) {
      return res.status(400).json({ error: 'Invalid media path' });
    }

    const normalizedPath = storagePath.toLowerCase();
    const [metaRows] = await pool.query(
      `SELECT id, mime_type, byte_size, sha256
       FROM media_assets
       WHERE storage_path = ?
       LIMIT 1`,
      [storagePath],
    );

    let meta = metaRows[0] || null;
    if (!meta) {
      const [fallbackRows] = await pool.query(
        `SELECT id, mime_type, byte_size, sha256
         FROM media_assets
         WHERE normalized_path = ?
         LIMIT 1`,
        [normalizedPath],
      );
      meta = fallbackRows[0] || null;
    }

    if (!meta) {
      return res.status(404).json({ error: 'Media asset not found' });
    }

    const totalSize = Number(meta.byte_size || 0);
    const etag = `"${meta.sha256}"`;

    res.setHeader('Content-Type', meta.mime_type || 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    if (req.method === 'HEAD') {
      res.setHeader('Content-Length', String(totalSize));
      return res.status(200).end();
    }

    const rangeHeader = req.headers.range;
    if (rangeHeader) {
      const parsed = parseRangeHeader(rangeHeader, totalSize);
      if (parsed?.invalid) {
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        return res.status(416).end();
      }

      if (parsed) {
        const length = parsed.end - parsed.start + 1;
        const [chunkRows] = await pool.query(
          'SELECT SUBSTRING(data, ?, ?) AS chunk FROM media_assets WHERE id = ? LIMIT 1',
          [parsed.start + 1, length, meta.id],
        );
        const chunk = chunkRows[0]?.chunk;
        if (!Buffer.isBuffer(chunk)) {
          return res.status(404).json({ error: 'Media chunk not found' });
        }

        res.status(206);
        res.setHeader('Content-Range', `bytes ${parsed.start}-${parsed.end}/${totalSize}`);
        res.setHeader('Content-Length', String(chunk.length));
        return res.send(chunk);
      }
    }

    const [dataRows] = await pool.query(
      'SELECT data FROM media_assets WHERE id = ? LIMIT 1',
      [meta.id],
    );
    const buffer = dataRows[0]?.data;
    if (!Buffer.isBuffer(buffer)) {
      return res.status(404).json({ error: 'Media data not found' });
    }

    res.setHeader('Content-Length', String(buffer.length));
    return res.status(200).send(buffer);
  } catch (error) {
    return res.status(500).json({ error: error?.message || 'Failed to serve media asset' });
  }
};

router.head('/media/*', handleMediaRequest);
router.get('/media/*', handleMediaRequest);

export default router;
