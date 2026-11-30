export const RECOVERY_MAX_HOURS = 999999.99;

export const clampRecoveryDecimal = (value, minimum = 0, maximum = RECOVERY_MAX_HOURS) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return Number(Math.max(minimum, Math.min(maximum, 0)).toFixed(2));
  }
  const clamped = Math.min(maximum, Math.max(minimum, parsed));
  return Number(clamped.toFixed(2));
};

export const normalizeRecoverySleepHours = (value, fallback = 7) => {
  const safeFallback = (() => {
    const parsedFallback = Number(fallback);
    if (!Number.isFinite(parsedFallback)) return 7;
    return Number(Math.min(24, Math.max(0, parsedFallback)).toFixed(1));
  })();

  if (value === undefined || value === null || value === '') {
    return safeFallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return safeFallback;
  }

  return Number(Math.min(24, Math.max(0, parsed)).toFixed(1));
};

export const calculateDynamicRecovery = (lastWorked, hoursNeeded, nowMs = Date.now()) => {
  const safeHoursNeeded = clampRecoveryDecimal(hoursNeeded, 0, RECOVERY_MAX_HOURS);
  if (!lastWorked || safeHoursNeeded <= 0) {
    return {
      hoursElapsed: 0,
      score: 100,
      overtrainingRisk: 0,
    };
  }

  const lastWorkedMs = new Date(lastWorked).getTime();
  if (!Number.isFinite(lastWorkedMs)) {
    return {
      hoursElapsed: 0,
      score: 100,
      overtrainingRisk: 0,
    };
  }

  const rawElapsed = (nowMs - lastWorkedMs) / (1000 * 60 * 60);
  const hoursElapsed = clampRecoveryDecimal(rawElapsed, 0, RECOVERY_MAX_HOURS);
  const score = Math.max(0, Math.min(100, Math.round((hoursElapsed / safeHoursNeeded) * 100)));

  return {
    hoursElapsed,
    score,
    overtrainingRisk: score < 30 ? 1 : 0,
  };
};

export const resolveSafeRecoveryTimestamp = (candidate, fallback = new Date()) => {
  if (candidate) {
    const parsed = new Date(candidate);
    if (Number.isFinite(parsed.getTime())) {
      return parsed;
    }
  }
  return fallback;
};

export const upsertMuscleRecoveryStatus = async (
  dbPool,
  {
    userId,
    muscleGroup,
    hoursNeeded,
    lastWorked,
    nowMs = Date.now(),
  },
) => {
  const safeHoursNeeded = clampRecoveryDecimal(hoursNeeded, 0, RECOVERY_MAX_HOURS);
  const effectiveLastWorked = resolveSafeRecoveryTimestamp(lastWorked, new Date(nowMs));
  const dynamic = calculateDynamicRecovery(effectiveLastWorked, safeHoursNeeded, nowMs);

  await dbPool.execute(
    `INSERT INTO muscle_recovery_status
       (user_id, muscle_group, recovery_percentage, hours_needed, hours_elapsed, last_worked, overtraining_risk)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       recovery_percentage = VALUES(recovery_percentage),
       hours_needed = VALUES(hours_needed),
       hours_elapsed = VALUES(hours_elapsed),
       last_worked = VALUES(last_worked),
       overtraining_risk = VALUES(overtraining_risk)`,
    [
      userId,
      muscleGroup,
      dynamic.score,
      safeHoursNeeded,
      dynamic.hoursElapsed,
      effectiveLastWorked,
      dynamic.overtrainingRisk,
    ],
  );

  return {
    hoursNeeded: safeHoursNeeded,
    hoursElapsed: dynamic.hoursElapsed,
    score: dynamic.score,
    overtrainingRisk: dynamic.overtrainingRisk,
    lastWorked: effectiveLastWorked,
  };
};
