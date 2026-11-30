/* eslint-env node */
import pool from '../database.js';
import { computeUserAnalysisScoring } from './insightScoring.js';

const cache = {
  onboarding: null,
  analysis: null,
  inFlight: null,
};

const parseNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(typeof value === 'string' ? value.trim() : value);
  return Number.isFinite(num) ? num : null;
};

const addToCount = (counter, key) => {
  const cleanKey = String(key ?? '').trim() || 'unknown';
  counter[cleanKey] = Number(counter[cleanKey] || 0) + 1;
};

const pushIfNumber = (arr, value) => {
  if (Number.isFinite(value)) arr.push(value);
};

const toAverage = (sum, count) => (count > 0 ? Number((sum / count).toFixed(2)) : null);

const percentile = (sortedValues, target) => {
  if (!sortedValues.length || !Number.isFinite(target)) return null;
  let left = 0;
  let right = sortedValues.length;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (sortedValues[mid] <= target) left = mid + 1;
    else right = mid;
  }
  return Number(((left / sortedValues.length) * 100).toFixed(1));
};

const bmiCategory = (bmi) => {
  if (!Number.isFinite(bmi)) return 'unknown';
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'healthy';
  if (bmi < 30) return 'overweight';
  return 'obesity';
};

const classifyWithBaseline = (value, baseline) => {
  if (!Number.isFinite(value) || !baseline || baseline.count < 2) return 'unknown';
  const variance = Math.max((baseline.sumSquares / baseline.count) - ((baseline.sum / baseline.count) ** 2), 0);
  const stdev = Math.sqrt(variance);
  const mean = baseline.sum / baseline.count;
  if (stdev < 1e-9) return 'average';
  if (value > mean + stdev) return 'high';
  if (value < mean - stdev) return 'low';
  return 'average';
};

const finalizeStat = (stat) => {
  if (!stat || stat.count === 0) {
    return { count: 0, average: null, min: null, max: null, stdev: null };
  }
  const mean = stat.sum / stat.count;
  const variance = Math.max((stat.sumSquares / stat.count) - (mean ** 2), 0);
  return {
    count: stat.count,
    average: Number(mean.toFixed(2)),
    min: Number(stat.min.toFixed(2)),
    max: Number(stat.max.toFixed(2)),
    stdev: Number(Math.sqrt(variance).toFixed(2)),
  };
};

const summarizeOnboardingDataset = async () => {
  const [rows] = await pool.query(
    `SELECT age, gender, resting_bpm, calories_burned, workout_frequency_days_week,
            workout_type, experience_level, bmi
     FROM dataset_gym_members_tracking
     ORDER BY id ASC`,
  );

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Onboarding dataset table is empty.');
  }

  const values = {
    age: [],
    bmi: [],
    restingBpm: [],
    caloriesBurned: [],
    workoutFrequency: [],
  };

  const distributions = {
    gender: {},
    workoutType: {},
    experienceLevel: {},
    workoutTypeByGender: {},
  };

  let caloriesSum = 0;
  let caloriesCount = 0;

  for (const row of rows) {
    const age = parseNumber(row.age);
    const bmi = parseNumber(row.bmi);
    const restingBpm = parseNumber(row.resting_bpm);
    const caloriesBurned = parseNumber(row.calories_burned);
    const workoutFrequency = parseNumber(row.workout_frequency_days_week);
    const gender = String(row.gender || '').trim() || 'unknown';
    const workoutType = String(row.workout_type || '').trim() || 'unknown';
    const levelRaw = parseNumber(row.experience_level);
    const experienceLevel = levelRaw === 1 ? 'beginner' : levelRaw === 2 ? 'intermediate' : levelRaw === 3 ? 'advanced' : 'unknown';

    pushIfNumber(values.age, age);
    pushIfNumber(values.bmi, bmi);
    pushIfNumber(values.restingBpm, restingBpm);
    pushIfNumber(values.caloriesBurned, caloriesBurned);
    pushIfNumber(values.workoutFrequency, workoutFrequency);

    if (Number.isFinite(caloriesBurned)) {
      caloriesSum += caloriesBurned;
      caloriesCount += 1;
    }

    addToCount(distributions.gender, gender);
    addToCount(distributions.workoutType, workoutType);
    addToCount(distributions.experienceLevel, experienceLevel);

    if (!distributions.workoutTypeByGender[gender]) distributions.workoutTypeByGender[gender] = {};
    addToCount(distributions.workoutTypeByGender[gender], workoutType);
  }

  Object.values(values).forEach((arr) => arr.sort((a, b) => a - b));

  return {
    source: 'dataset_gym_members_tracking',
    loadedAt: new Date().toISOString(),
    rowCount: rows.length,
    averages: {
      age: toAverage(values.age.reduce((acc, n) => acc + n, 0), values.age.length),
      bmi: toAverage(values.bmi.reduce((acc, n) => acc + n, 0), values.bmi.length),
      restingBpm: toAverage(values.restingBpm.reduce((acc, n) => acc + n, 0), values.restingBpm.length),
      caloriesBurned: toAverage(caloriesSum, caloriesCount),
      workoutFrequency: toAverage(values.workoutFrequency.reduce((acc, n) => acc + n, 0), values.workoutFrequency.length),
    },
    distributions,
    values,
  };
};

const readAggregateStat = (row, prefix) => {
  const count = Number(row[`${prefix}_count`] || 0);
  if (count === 0) {
    return { count: 0, sum: 0, sumSquares: 0, min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY };
  }
  return {
    count,
    sum: Number(row[`${prefix}_sum`] || 0),
    sumSquares: Number(row[`${prefix}_sum_sq`] || 0),
    min: Number(row[`${prefix}_min`]),
    max: Number(row[`${prefix}_max`]),
  };
};

const loadDistribution = async (column) => {
  const [rows] = await pool.query(
    `SELECT COALESCE(NULLIF(TRIM(${column}), ''), 'unknown') AS bucket, COUNT(*) AS n
     FROM dataset_health_fitness
     GROUP BY bucket`,
  );
  const out = {};
  for (const row of rows) {
    out[String(row.bucket || 'unknown')] = Number(row.n || 0);
  }
  return out;
};

const summarizeAnalysisDataset = async () => {
  const [[aggRows], gender, activityType, intensity, smokingStatus, healthCondition] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*) AS row_count,
         COUNT(age) AS age_count, SUM(age) AS age_sum, SUM(age * age) AS age_sum_sq, MIN(age) AS age_min, MAX(age) AS age_max,
         COUNT(bmi) AS bmi_count, SUM(bmi) AS bmi_sum, SUM(bmi * bmi) AS bmi_sum_sq, MIN(bmi) AS bmi_min, MAX(bmi) AS bmi_max,
         COUNT(daily_steps) AS dailySteps_count, SUM(daily_steps) AS dailySteps_sum, SUM(daily_steps * daily_steps) AS dailySteps_sum_sq, MIN(daily_steps) AS dailySteps_min, MAX(daily_steps) AS dailySteps_max,
         COUNT(hours_sleep) AS hoursSleep_count, SUM(hours_sleep) AS hoursSleep_sum, SUM(hours_sleep * hours_sleep) AS hoursSleep_sum_sq, MIN(hours_sleep) AS hoursSleep_min, MAX(hours_sleep) AS hoursSleep_max,
         COUNT(stress_level) AS stressLevel_count, SUM(stress_level) AS stressLevel_sum, SUM(stress_level * stress_level) AS stressLevel_sum_sq, MIN(stress_level) AS stressLevel_min, MAX(stress_level) AS stressLevel_max,
         COUNT(hydration_level) AS hydrationLevel_count, SUM(hydration_level) AS hydrationLevel_sum, SUM(hydration_level * hydration_level) AS hydrationLevel_sum_sq, MIN(hydration_level) AS hydrationLevel_min, MAX(hydration_level) AS hydrationLevel_max,
         COUNT(resting_heart_rate) AS restingHeartRate_count, SUM(resting_heart_rate) AS restingHeartRate_sum, SUM(resting_heart_rate * resting_heart_rate) AS restingHeartRate_sum_sq, MIN(resting_heart_rate) AS restingHeartRate_min, MAX(resting_heart_rate) AS restingHeartRate_max,
         COUNT(blood_pressure_systolic) AS systolic_count, SUM(blood_pressure_systolic) AS systolic_sum, SUM(blood_pressure_systolic * blood_pressure_systolic) AS systolic_sum_sq, MIN(blood_pressure_systolic) AS systolic_min, MAX(blood_pressure_systolic) AS systolic_max,
         COUNT(blood_pressure_diastolic) AS diastolic_count, SUM(blood_pressure_diastolic) AS diastolic_sum, SUM(blood_pressure_diastolic * blood_pressure_diastolic) AS diastolic_sum_sq, MIN(blood_pressure_diastolic) AS diastolic_min, MAX(blood_pressure_diastolic) AS diastolic_max,
         COUNT(fitness_level) AS fitnessLevel_count, SUM(fitness_level) AS fitnessLevel_sum, SUM(fitness_level * fitness_level) AS fitnessLevel_sum_sq, MIN(fitness_level) AS fitnessLevel_min, MAX(fitness_level) AS fitnessLevel_max
       FROM dataset_health_fitness`,
    ),
    loadDistribution('gender'),
    loadDistribution('activity_type'),
    loadDistribution('intensity'),
    loadDistribution('smoking_status'),
    loadDistribution('health_condition'),
  ]);

  const agg = aggRows[0] || {};
  const rowCount = Number(agg.row_count || 0);
  if (rowCount === 0) {
    throw new Error('Analysis dataset table is empty.');
  }

  const stats = {
    age: readAggregateStat(agg, 'age'),
    bmi: readAggregateStat(agg, 'bmi'),
    dailySteps: readAggregateStat(agg, 'dailySteps'),
    hoursSleep: readAggregateStat(agg, 'hoursSleep'),
    stressLevel: readAggregateStat(agg, 'stressLevel'),
    hydrationLevel: readAggregateStat(agg, 'hydrationLevel'),
    restingHeartRate: readAggregateStat(agg, 'restingHeartRate'),
    systolic: readAggregateStat(agg, 'systolic'),
    diastolic: readAggregateStat(agg, 'diastolic'),
    fitnessLevel: readAggregateStat(agg, 'fitnessLevel'),
  };

  return {
    source: 'dataset_health_fitness',
    loadedAt: new Date().toISOString(),
    rowCount,
    stats,
    summary: {
      age: finalizeStat(stats.age),
      bmi: finalizeStat(stats.bmi),
      dailySteps: finalizeStat(stats.dailySteps),
      hoursSleep: finalizeStat(stats.hoursSleep),
      stressLevel: finalizeStat(stats.stressLevel),
      hydrationLevel: finalizeStat(stats.hydrationLevel),
      restingHeartRate: finalizeStat(stats.restingHeartRate),
      bloodPressureSystolic: finalizeStat(stats.systolic),
      bloodPressureDiastolic: finalizeStat(stats.diastolic),
      fitnessLevel: finalizeStat(stats.fitnessLevel),
    },
    distributions: {
      gender,
      activityType,
      intensity,
      smokingStatus,
      healthCondition,
    },
  };
};

const ensureLoaded = async ({ forceRefresh = false } = {}) => {
  if (!forceRefresh && cache.onboarding && cache.analysis) {
    return cache;
  }

  if (!forceRefresh && cache.inFlight) return cache.inFlight;

  cache.inFlight = (async () => {
    const [onboarding, analysis] = await Promise.all([
      summarizeOnboardingDataset(),
      summarizeAnalysisDataset(),
    ]);
    cache.onboarding = onboarding;
    cache.analysis = analysis;
    return cache;
  })();

  try {
    await cache.inFlight;
  } finally {
    cache.inFlight = null;
  }
  return cache;
};

export const getDatasetOverview = async ({ forceRefresh = false } = {}) => {
  const loaded = await ensureLoaded({ forceRefresh });
  return {
    syntheticOnly: true,
    onboarding: {
      source: loaded.onboarding.source,
      loadedAt: loaded.onboarding.loadedAt,
      rowCount: loaded.onboarding.rowCount,
      averages: loaded.onboarding.averages,
      distributions: loaded.onboarding.distributions,
    },
    analysis: {
      source: loaded.analysis.source,
      loadedAt: loaded.analysis.loadedAt,
      rowCount: loaded.analysis.rowCount,
      summary: loaded.analysis.summary,
      distributions: loaded.analysis.distributions,
    },
  };
};

export const buildOnboardingInsights = async (payload = {}) => {
  const loaded = await ensureLoaded();
  const onboarding = loaded.onboarding;

  const age = parseNumber(payload.age);
  const gender = String(payload.gender || '').trim() || null;
  const weightKg = parseNumber(payload.weightKg ?? payload.weight_kg ?? payload.weight);
  const heightMRaw = parseNumber(payload.heightM ?? payload.height_m ?? payload.height);
  const heightCm = parseNumber(payload.heightCm ?? payload.height_cm);
  const workoutFrequency = parseNumber(payload.workoutFrequency ?? payload.workout_frequency);
  const restingBpm = parseNumber(payload.restingBpm ?? payload.resting_bpm);

  const heightM = Number.isFinite(heightMRaw) ? heightMRaw : (Number.isFinite(heightCm) ? heightCm / 100 : null);
  const bmi = Number.isFinite(weightKg) && Number.isFinite(heightM) && heightM > 0 ? Number((weightKg / (heightM ** 2)).toFixed(2)) : null;

  const bmiPercentile = percentile(onboarding.values.bmi, bmi);
  const agePercentile = percentile(onboarding.values.age, age);
  const restingPercentile = percentile(onboarding.values.restingBpm, restingBpm);

  const genderWorkouts = gender && onboarding.distributions.workoutTypeByGender[gender]
    ? onboarding.distributions.workoutTypeByGender[gender]
    : onboarding.distributions.workoutType;

  const suggestedWorkoutTypes = Object.entries(genderWorkouts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name);

  let suggestedLevel = 'Beginner';
  if (Number.isFinite(workoutFrequency)) {
    if (workoutFrequency >= 5) suggestedLevel = 'Advanced';
    else if (workoutFrequency >= 3) suggestedLevel = 'Intermediate';
  }

  return {
    syntheticOnly: true,
    metrics: {
      age,
      gender,
      bmi,
      workoutFrequency,
      restingBpm,
    },
    baselinePosition: {
      agePercentile,
      bmiPercentile,
      restingBpmPercentile: restingPercentile,
    },
    interpretation: {
      bmiCategory: bmiCategory(bmi),
      suggestedExperienceLevel: suggestedLevel,
      suggestedWorkoutTypes,
      notes: [
        'Onboarding suggestions are benchmarked against synthetic data and are for coaching UX only.',
      ],
    },
  };
};

export const buildUserAnalysisInsights = async (payload = {}) => {
  const loaded = await ensureLoaded();
  const baseline = loaded.analysis.stats;

  const hoursSleep = parseNumber(payload.hoursSleep ?? payload.hours_sleep);
  const stressLevel = parseNumber(payload.stressLevel ?? payload.stress_level);
  const dailySteps = parseNumber(payload.dailySteps ?? payload.daily_steps);
  const hydrationLevel = parseNumber(payload.hydrationLevel ?? payload.hydration_level);
  const restingHeartRate = parseNumber(payload.restingHeartRate ?? payload.resting_heart_rate);
  const systolic = parseNumber(payload.systolic ?? payload.blood_pressure_systolic);
  const diastolic = parseNumber(payload.diastolic ?? payload.blood_pressure_diastolic);
  const smokingStatus = String(payload.smokingStatus ?? payload.smoking_status ?? '').trim() || null;

  const classifications = {
    sleep: classifyWithBaseline(hoursSleep, baseline.hoursSleep),
    stress: classifyWithBaseline(stressLevel, baseline.stressLevel),
    steps: classifyWithBaseline(dailySteps, baseline.dailySteps),
    hydration: classifyWithBaseline(hydrationLevel, baseline.hydrationLevel),
    restingHeartRate: classifyWithBaseline(restingHeartRate, baseline.restingHeartRate),
    systolic: classifyWithBaseline(systolic, baseline.systolic),
    diastolic: classifyWithBaseline(diastolic, baseline.diastolic),
  };

  const scoring = computeUserAnalysisScoring({
    input: payload,
    classifications,
  });

  const recommendations = [];
  if (classifications.sleep === 'low') recommendations.push('Increase sleep consistency toward baseline average.');
  if (classifications.stress === 'high') recommendations.push('Reduce stress load or lower workout intensity for recovery days.');
  if (classifications.steps === 'low') recommendations.push('Increase daily movement volume gradually (walking targets).');
  if (classifications.hydration === 'low') recommendations.push('Raise hydration level around sessions and during the day.');
  if (classifications.restingHeartRate === 'high') recommendations.push('Monitor recovery and reduce weekly training load temporarily.');
  if (classifications.systolic === 'high' || classifications.diastolic === 'high') {
    recommendations.push('Blood pressure appears above synthetic baseline; seek professional guidance if persistent.');
  }
  if (smokingStatus && /^current$/i.test(smokingStatus)) {
    recommendations.push('Smoking status is linked with lower fitness outcomes in baseline data.');
  }
  recommendations.push(...(scoring?.safety?.recommendations || []));

  return {
    syntheticOnly: true,
    score: scoring.recoveryScore,
    riskScore: scoring.riskScore,
    confidenceScore: scoring.confidenceScore,
    readinessScore: scoring.readinessScore,
    classifications,
    baselines: loaded.analysis.summary,
    recommendations: [...new Set(recommendations)],
    safety: scoring.safety,
    scoring,
  };
};
