import { getLocalMediaUrl } from './workoutMedia';

const badgeUrl = (fileName: string) => getLocalMediaUrl(`badges/${fileName}`);

const firstRecordBadge = badgeUrl('firstRecord.webp');
const firstRecordBadgeOff = badgeUrl('firstRecord_off.webp');
const firstRoutineBadge = badgeUrl('firstRoutine.webp');
const firstRoutineBadgeOff = badgeUrl('firstRoutine_off.webp');
const firstStepBadge = badgeUrl('firstStep.webp');
const firstStepBadgeOff = badgeUrl('firstStep_off.webp');
const firstWorkoutBadge = badgeUrl('firstWorkout.webp');
const firstWorkoutBadgeOff = badgeUrl('firstWorkout_off.webp');
const hours10Badge = badgeUrl('hours10.webp');
const hours10BadgeOff = badgeUrl('hours10_off.webp');
const hours50Badge = badgeUrl('hours50.webp');
const hours50BadgeOff = badgeUrl('hours50_off.webp');
const hours100Badge = badgeUrl('hours100.webp');
const hours100BadgeOff = badgeUrl('hours100_off.webp');
const sets100Badge = badgeUrl('sets100.webp');
const sets100BadgeOff = badgeUrl('sets100_off.webp');
const sets1000Badge = badgeUrl('sets1000.webp');
const sets1000BadgeOff = badgeUrl('sets1000_off.webp');
const streak3Badge = badgeUrl('streak3.webp');
const streak3BadgeOff = badgeUrl('streak3_off.webp');
const streak7Badge = badgeUrl('streak7.webp');
const streak7BadgeOff = badgeUrl('streak7_off.webp');
const streak30Badge = badgeUrl('streak30.webp');
const streak30BadgeOff = badgeUrl('streak30_off.webp');
const streak100Badge = badgeUrl('streak100.webp');
const streak100BadgeOff = badgeUrl('streak100_off.webp');
const tonne1Badge = badgeUrl('tonne1.webp');
const tonne1BadgeOff = badgeUrl('tonne1_off.webp');
const tonnes10Badge = badgeUrl('tonnes10.webp');
const tonnes10BadgeOff = badgeUrl('tonnes10_off.webp');
const tonnes100Badge = badgeUrl('tonnes100.webp');
const tonnes100BadgeOff = badgeUrl('tonnes100_off.webp');
const workouts10Badge = badgeUrl('workouts10.webp');
const workouts10BadgeOff = badgeUrl('workouts10_off.webp');
const workouts50Badge = badgeUrl('workouts50.webp');
const workouts50BadgeOff = badgeUrl('workouts50_off.webp');
const workouts100Badge = badgeUrl('workouts100.webp');
const workouts100BadgeOff = badgeUrl('workouts100_off.webp');
const workouts365Badge = badgeUrl('workouts365.webp');
const workouts365BadgeOff = badgeUrl('workouts365_off.webp');

type BadgePair = {
  active: string;
  locked: string;
};

type MissionBadgeInput = {
  title?: unknown;
  description?: unknown;
  metricKey?: unknown;
  target?: unknown;
  completed?: unknown;
  type?: unknown;
  category?: unknown;
};

const BADGES = {
  firstRecord: { active: firstRecordBadge, locked: firstRecordBadgeOff },
  firstRoutine: { active: firstRoutineBadge, locked: firstRoutineBadgeOff },
  firstStep: { active: firstStepBadge, locked: firstStepBadgeOff },
  firstWorkout: { active: firstWorkoutBadge, locked: firstWorkoutBadgeOff },
  hours10: { active: hours10Badge, locked: hours10BadgeOff },
  hours50: { active: hours50Badge, locked: hours50BadgeOff },
  hours100: { active: hours100Badge, locked: hours100BadgeOff },
  sets100: { active: sets100Badge, locked: sets100BadgeOff },
  sets1000: { active: sets1000Badge, locked: sets1000BadgeOff },
  streak3: { active: streak3Badge, locked: streak3BadgeOff },
  streak7: { active: streak7Badge, locked: streak7BadgeOff },
  streak30: { active: streak30Badge, locked: streak30BadgeOff },
  streak100: { active: streak100Badge, locked: streak100BadgeOff },
  tonne1: { active: tonne1Badge, locked: tonne1BadgeOff },
  tonnes10: { active: tonnes10Badge, locked: tonnes10BadgeOff },
  tonnes100: { active: tonnes100Badge, locked: tonnes100BadgeOff },
  workouts10: { active: workouts10Badge, locked: workouts10BadgeOff },
  workouts50: { active: workouts50Badge, locked: workouts50BadgeOff },
  workouts100: { active: workouts100Badge, locked: workouts100BadgeOff },
  workouts365: { active: workouts365Badge, locked: workouts365BadgeOff },
} satisfies Record<string, BadgePair>;

const normalize = (value: unknown) => String(value || '').trim().toLowerCase();

const byTarget = (target: number, tiers: Array<[number, BadgePair]>, fallback: BadgePair) => {
  for (const [minimum, badge] of tiers) {
    if (target >= minimum) return badge;
  }
  return fallback;
};

export const getMissionBadgeImage = (input: MissionBadgeInput) => {
  const title = normalize(input.title);
  const description = normalize(input.description);
  const metricKey = normalize(input.metricKey);
  const type = normalize(input.type);
  const category = normalize(input.category);
  const target = Math.max(0, Number(input.target || 0));
  const haystack = `${title} ${description} ${metricKey} ${type} ${category}`;

  let badge: BadgePair = BADGES.firstStep;

  if (haystack.includes('workout') || haystack.includes('logged_exercises') || haystack.includes('exercise')) {
    badge = target <= 1 || haystack.includes('first') || haystack.includes('starter')
      ? BADGES.firstWorkout
      : byTarget(target, [[365, BADGES.workouts365], [100, BADGES.workouts100], [50, BADGES.workouts50], [10, BADGES.workouts10]], BADGES.workouts10);
  } else if (haystack.includes('streak') || haystack.includes('consistency') || haystack.includes('routine') || haystack.includes('plan')) {
    badge = haystack.includes('routine')
      ? BADGES.firstRoutine
      : byTarget(target, [[100, BADGES.streak100], [30, BADGES.streak30], [7, BADGES.streak7], [3, BADGES.streak3]], BADGES.streak3);
  } else if (haystack.includes('volume') || haystack.includes('tonne') || haystack.includes('lifted_weight') || haystack.includes('load')) {
    badge = byTarget(target, [[100000, BADGES.tonnes100], [10000, BADGES.tonnes10], [1000, BADGES.tonne1]], BADGES.tonne1);
  } else if (haystack.includes('set')) {
    badge = byTarget(target, [[1000, BADGES.sets1000], [100, BADGES.sets100]], BADGES.sets100);
  } else if (haystack.includes('hour') || haystack.includes('duration') || haystack.includes('time')) {
    badge = byTarget(target, [[100, BADGES.hours100], [50, BADGES.hours50], [10, BADGES.hours10]], BADGES.hours10);
  } else if (haystack.includes('record') || haystack.includes('progress') || haystack.includes('weight') || haystack.includes('rep')) {
    badge = BADGES.firstRecord;
  } else if (haystack.includes('challenge') || haystack.includes('friend') || haystack.includes('post') || haystack.includes('blog') || haystack.includes('social') || haystack.includes('coach') || haystack.includes('recovery')) {
    badge = BADGES.firstStep;
  }

  return input.completed ? badge.active : badge.locked;
};
