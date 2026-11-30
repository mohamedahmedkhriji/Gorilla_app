import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RECOVERY_MAX_HOURS,
  calculateDynamicRecovery,
  clampRecoveryDecimal,
  normalizeRecoverySleepHours,
  upsertMuscleRecoveryStatus,
} from './recoveryService.js';

test('normalizeRecoverySleepHours preserves zero and clamps extreme bounds', () => {
  assert.equal(normalizeRecoverySleepHours(0, 7), 0);
  assert.equal(normalizeRecoverySleepHours('7.25', 7), 7.3);
  assert.equal(normalizeRecoverySleepHours(-3, 7), 0);
  assert.equal(normalizeRecoverySleepHours(120, 7), 24);
  assert.equal(normalizeRecoverySleepHours(undefined, 8), 8);
  assert.equal(normalizeRecoverySleepHours('not-a-number', 6.5), 6.5);
});

test('calculateDynamicRecovery handles large elapsed hours safely without out-of-range overflow', () => {
  const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);
  const oldWorkoutMs = Date.UTC(2026, 9, 6, 13, 48, 20); // ~1318 hours ago

  const result = calculateDynamicRecovery(new Date(oldWorkoutMs), 63.04, nowMs);
  assert.ok(result.hoursElapsed > 999.99);
  assert.ok(result.hoursElapsed <= RECOVERY_MAX_HOURS);
  assert.equal(result.score, 100);
  assert.equal(result.overtrainingRisk, 0);
});

test('calculateDynamicRecovery computes partial recovery and overtraining risk accurately', () => {
  const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);
  const fourHoursAgo = new Date(nowMs - 4 * 3600 * 1000);
  const halfDone = calculateDynamicRecovery(fourHoursAgo, 8, nowMs);
  assert.equal(halfDone.hoursElapsed, 4);
  assert.equal(halfDone.score, 50);
  assert.equal(halfDone.overtrainingRisk, 0);

  const fatigued = calculateDynamicRecovery(new Date(nowMs - 2 * 3600 * 1000), 48, nowMs);
  assert.equal(fatigued.score, 4);
  assert.equal(fatigued.overtrainingRisk, 1);

  assert.deepEqual(calculateDynamicRecovery(null, 48, nowMs), {
    hoursElapsed: 0,
    score: 100,
    overtrainingRisk: 0,
  });
});

test('upsertMuscleRecoveryStatus writes computed progress and clamps overflow values', async () => {
  const calls = [];
  const fakePool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      return [{ affectedRows: 1 }];
    },
  };

  const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);
  const res = await upsertMuscleRecoveryStatus(fakePool, {
    userId: 16,
    muscleGroup: 'Chest',
    hoursNeeded: 48,
    lastWorked: new Date(nowMs - 12 * 3600 * 1000),
    nowMs,
  });

  assert.equal(res.score, 25);
  assert.equal(res.hoursElapsed, 12);
  assert.equal(res.overtrainingRisk, 1);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].params.slice(0, 5), [16, 'Chest', 25, 48, 12]);

  assert.equal(clampRecoveryDecimal(99999999, 0), RECOVERY_MAX_HOURS);
});
