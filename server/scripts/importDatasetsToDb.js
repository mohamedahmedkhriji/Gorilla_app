/* eslint-env node */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pool from '../database.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const DEFAULT_DATASET_DIR = path.join(ROOT_DIR, 'dataset');

const BATCH_SIZE = 1500;
const COMMIT_INTERVAL_BATCHES = 10;

const toKey = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const toNullableNumber = (value) => {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
};

const toNumberOrZero = (value) => toNullableNumber(value) ?? 0;

const parseCsvRow = (line) => {
  const row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(field);
      field = '';
      continue;
    }

    field += char;
  }

  row.push(field);
  return row.map((cell) => String(cell ?? '').trim());
};

const rowObject = (header, cells) => {
  const row = {};
  for (let i = 0; i < header.length; i += 1) {
    row[header[i]] = cells[i] ?? '';
  }
  return row;
};

const importFoodNutrition = async (conn, datasetDir) => {
  const filePath = path.join(datasetDir, 'daily_food_nutrition_dataset.csv');
  if (!fs.existsSync(filePath)) throw new Error(`Missing dataset file: ${filePath}`);

  const raw = fs.readFileSync(filePath, 'utf8');
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) throw new Error('Food nutrition CSV is empty');

  const header = parseCsvRow(lines[0]).map(toKey);
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const row = rowObject(header, parseCsvRow(lines[i]));
    rows.push([
      String(row.food_item || '').trim(),
      String(row.category || '').trim(),
      toNumberOrZero(row.calories_kcal),
      toNumberOrZero(row.protein_g),
      toNumberOrZero(row.carbohydrates_g),
      toNumberOrZero(row.fat_g),
      toNumberOrZero(row.fiber_g),
      toNumberOrZero(row.sugars_g),
      toNumberOrZero(row.sodium_mg),
      toNumberOrZero(row.cholesterol_mg),
      String(row.meal_type || '').trim(),
      toNumberOrZero(row.water_intake_ml),
    ]);
  }

  await conn.query('TRUNCATE TABLE dataset_food_nutrition');
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    await conn.query(
      `INSERT INTO dataset_food_nutrition
         (food_item, category, calories_kcal, protein_g, carbohydrates_g, fat_g, fiber_g, sugars_g, sodium_mg, cholesterol_mg, meal_type, water_intake_ml)
       VALUES ?`,
      [rows.slice(i, i + BATCH_SIZE)],
    );
  }

  return rows.length;
};

const importGymMembersTracking = async (conn, datasetDir) => {
  const filePath = path.join(datasetDir, 'gym_members_exercise_tracking_synthetic_data.csv');
  if (!fs.existsSync(filePath)) throw new Error(`Missing dataset file: ${filePath}`);

  const raw = fs.readFileSync(filePath, 'utf8');
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) throw new Error('Gym members tracking CSV is empty');

  const header = parseCsvRow(lines[0]).map(toKey);
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const row = rowObject(header, parseCsvRow(lines[i]));
    rows.push([
      toNullableNumber(row.age),
      String(row.gender || '').trim() || 'unknown',
      toNullableNumber(row.weight_kg),
      toNullableNumber(row.height_m),
      toNullableNumber(row.max_bpm),
      toNullableNumber(row.avg_bpm),
      toNullableNumber(row.resting_bpm),
      toNullableNumber(row.session_duration_hours),
      toNullableNumber(row.calories_burned),
      String(row.workout_type || '').trim() || 'unknown',
      toNullableNumber(row.fat_percentage),
      toNullableNumber(row.water_intake_liters),
      toNullableNumber(row.workout_frequency_days_week),
      toNullableNumber(row.experience_level),
      toNullableNumber(row.bmi),
    ]);
  }

  await conn.query('TRUNCATE TABLE dataset_gym_members_tracking');
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    await conn.query(
      `INSERT INTO dataset_gym_members_tracking
         (age, gender, weight_kg, height_m, max_bpm, avg_bpm, resting_bpm, session_duration_hours, calories_burned, workout_type, fat_percentage, water_intake_liters, workout_frequency_days_week, experience_level, bmi)
       VALUES ?`,
      [rows.slice(i, i + BATCH_SIZE)],
    );
  }

  return rows.length;
};

const importHealthFitness = async (conn, datasetDir) => {
  const filePath = path.join(datasetDir, 'health_fitness_dataset.csv');
  if (!fs.existsSync(filePath)) throw new Error(`Missing dataset file: ${filePath}`);

  await conn.query('TRUNCATE TABLE dataset_health_fitness');

  const stream = fs.createReadStream(filePath);
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  let header = [];
  let isFirst = true;
  let batch = [];
  let batchCount = 0;
  let totalRows = 0;

  const flushBatch = async () => {
    if (!batch.length) return;
    if (batchCount % COMMIT_INTERVAL_BATCHES === 0) {
      await conn.beginTransaction();
    }
    await conn.query(
      `INSERT INTO dataset_health_fitness
         (participant_id, record_date, age, gender, height_cm, weight_kg, activity_type, duration_minutes, intensity, calories_burned, avg_heart_rate, hours_sleep, stress_level, daily_steps, hydration_level, bmi, resting_heart_rate, blood_pressure_systolic, blood_pressure_diastolic, health_condition, smoking_status, fitness_level)
       VALUES ?`,
      [batch],
    );
    batch = [];
    batchCount += 1;
    if (batchCount % COMMIT_INTERVAL_BATCHES === 0) {
      await conn.commit();
    }
  };

  try {
    for await (const line of rl) {
      if (!line || !line.trim()) continue;
      const cells = parseCsvRow(line);
      if (isFirst) {
        header = cells.map(toKey);
        isFirst = false;
        continue;
      }

      const row = rowObject(header, cells);
      batch.push([
        toNullableNumber(row.participant_id),
        row.date ? String(row.date).trim() : null,
        toNullableNumber(row.age),
        String(row.gender || '').trim() || 'unknown',
        toNullableNumber(row.height_cm),
        toNullableNumber(row.weight_kg),
        String(row.activity_type || '').trim() || 'unknown',
        toNullableNumber(row.duration_minutes),
        String(row.intensity || '').trim() || 'unknown',
        toNullableNumber(row.calories_burned),
        toNullableNumber(row.avg_heart_rate),
        toNullableNumber(row.hours_sleep),
        toNullableNumber(row.stress_level),
        toNullableNumber(row.daily_steps),
        toNullableNumber(row.hydration_level),
        toNullableNumber(row.bmi),
        toNullableNumber(row.resting_heart_rate),
        toNullableNumber(row.blood_pressure_systolic),
        toNullableNumber(row.blood_pressure_diastolic),
        String(row.health_condition || '').trim() || 'unknown',
        String(row.smoking_status || '').trim() || 'unknown',
        toNullableNumber(row.fitness_level),
      ]);
      totalRows += 1;

      if (batch.length >= BATCH_SIZE) {
        await flushBatch();
        if (totalRows % 100000 < BATCH_SIZE) {
          console.log(`Imported health_fitness rows: ${totalRows}`);
        }
      }
    }

    if (batch.length) {
      await flushBatch();
    }
    if (batchCount % COMMIT_INTERVAL_BATCHES !== 0) {
      await conn.commit();
    }
  } catch (error) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback errors when not in transaction
    }
    throw error;
  }

  return totalRows;
};

const PDF_CHUNK_BYTES = 4 * 1024 * 1024;

const importHypertrophyPdf = async (conn, datasetDir) => {
  const fileName = 'Fundamentals Hypertrophy Program.pdf';
  const filePath = path.join(datasetDir, fileName);
  if (!fs.existsSync(filePath)) throw new Error(`Missing dataset PDF: ${filePath}`);

  const buffer = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const storagePath = `dataset/${fileName}`;
  const firstChunk = buffer.subarray(0, PDF_CHUNK_BYTES);

  await conn.beginTransaction();
  try {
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
      [storagePath, storagePath.toLowerCase(), fileName, 'application/pdf', buffer.length, sha256, firstChunk],
    );

    for (let offset = PDF_CHUNK_BYTES; offset < buffer.length; offset += PDF_CHUNK_BYTES) {
      const nextChunk = buffer.subarray(offset, offset + PDF_CHUNK_BYTES);
      await conn.query(
        'UPDATE media_assets SET data = CONCAT(data, ?) WHERE storage_path = ?',
        [nextChunk, storagePath],
      );
    }

    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  }

  return { storagePath, byteSize: buffer.length };
};

const run = async () => {
  const args = process.argv.slice(2);
  const pdfOnly = args.includes('--pdf-only');
  const dirArg = args.find((arg) => !arg.startsWith('--'));
  const datasetDir = dirArg || DEFAULT_DATASET_DIR;
  const conn = await pool.getConnection();
  try {
    if (pdfOnly) {
      const pdfResult = await importHypertrophyPdf(conn, datasetDir);
      console.log('PDF import complete:', JSON.stringify({ pdfResult }, null, 2));
      return;
    }

    const foodRows = await importFoodNutrition(conn, datasetDir);
    const gymMemberRows = await importGymMembersTracking(conn, datasetDir);
    const healthFitnessRows = await importHealthFitness(conn, datasetDir);
    const pdfResult = await importHypertrophyPdf(conn, datasetDir);

    console.log(
      'Dataset import complete:',
      JSON.stringify({ foodRows, gymMemberRows, healthFitnessRows, pdfResult }, null, 2),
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
