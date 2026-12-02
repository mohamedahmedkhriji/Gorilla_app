import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Apple, ArrowLeft, Bell, Bot, BookOpen, Check, ChevronRight, Crown, Gamepad2, LoaderCircle, MoonStar, Search, ShoppingBag, X, type LucideIcon } from 'lucide-react';
import { Barbell, CirclesThree } from '@phosphor-icons/react';
import { CoachmarkOverlay, type CoachmarkStep } from '../components/coachmarks/CoachmarkOverlay';
import { WorkoutCard } from '../components/dashboard/WorkoutCard';
import { FriendsList, FriendMember } from './FriendsList';
import { FriendProfile } from './FriendProfile';
import { CoachList } from './CoachList';
import { Messaging } from './Messaging';
import { Calculator } from './Calculator';
import { ExerciseLibrary } from './ExerciseLibrary';
import type { ExerciseRemoteMedia } from '../services/exerciseVideos';
import { BooksLibrary } from './BooksLibrary';
import { MyNutrition } from './MyNutrition';
import { Shop } from './Shop';
import { ExerciseVideoScreen } from '../components/workout/ExerciseVideoScreen';
import { MuscleRecoveryScreen } from '../components/progress/MuscleRecoveryScreen';
import { RankingsRewardsScreen } from '../components/profile/RankingsRewardsScreen';
import { FriendChallengeScreen } from '../components/profile/FriendChallengeScreen';
import { NotificationsScreen } from '../components/notifications/NotificationsScreen';
import { HOME_CARD_TITLE_CLASS } from '../components/home/homeCardStyles';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import {
  getCoachmarkUserScope,
  HOME_COACHMARK_TOUR_ID,
  HOME_COACHMARK_VERSION,
  incrementCoachmarkVisitCount,
  patchCoachmarkProgress,
  readCoachmarkProgress,
} from '../services/coachmarks';
import { getRankBadgeImage } from '../services/rankTheme';
import { emojiGymFriendsBg, emojiProfile, emojiShop } from '../services/emojiTheme';
import { AppLanguage, getActiveLanguage, pickLanguage } from '../services/language';
import { formatWorkoutDayLabel, normalizeWorkoutDayKey } from '../services/workoutDayLabel';
import {
  clearTodayWorkoutSelection,
  readTodayWorkoutSelection,
  TODAY_WORKOUT_SELECTION_UPDATED_EVENT,
  type TodayWorkoutSelection,
} from '../services/todayWorkoutSelection';
import { offlineCacheKeys, readOfflineCacheValue } from '../services/offlineCache';
import { OPEN_PICKED_WORKOUT_PLAN } from '../services/workoutNavigation';
import { toFriendChallengeCardId } from '../services/friendChallenges';
import { useScrollToTopOnChange } from '../shared/scroll';
import { ScreenSection, ScreenTransition, getNavigationDirection } from '../components/ui/ScreenTransition';

interface HomeProps {
  onNavigate: (tab: string, day?: string) => void;
  onTabBarVisibilityChange?: (visible: boolean) => void;
  requestedView?: 'exercises' | null;
  onRequestedViewConsumed?: () => void;
  resetSignal?: number;
  guidedTourActive?: boolean;
  onGuidedTourComplete?: () => void;
  onGuidedTourDismiss?: () => void;
}

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('appUser') || localStorage.getItem('user') || '{}');
  } catch {
    return {};
  }
};

const isFemaleHomeUser = (value: unknown) => {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'woman' || normalized === 'female' || normalized === 'f' || normalized === 'girl' || normalized === 'girls' || normalized === 'femme';
};

const readHomeStyleGender = () => {
  try {
    return String(localStorage.getItem('appStyleGender') || '').trim().toLowerCase();
  } catch {
    return '';
  }
};

const toScopePart = (value: unknown) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_');

const getUserStorageScope = (user: any) => {
  const userId = Number(user?.id || 0);
  if (Number.isInteger(userId) && userId > 0) return `id_${userId}`;

  const email = toScopePart(user?.email);
  if (email) return `email_${email}`;

  const phone = toScopePart(user?.phone);
  if (phone) return `phone_${phone}`;

  const name = toScopePart(user?.name);
  if (name) return `name_${name}`;

  return 'guest';
};

const getWorkoutStorageKeys = (user: any) => {
  const scope = getUserStorageScope(user);
  return {
    workoutDate: `workoutDate:${scope}`,
    completedExercises: `completedExercises:${scope}`,
    exerciseSets: `exerciseSets:${scope}`,
    extraExercises: `extraExercises:${scope}`,
    exerciseCount: `exerciseCount:${scope}`,
    exerciseSnapshot: `exerciseSnapshot:${scope}`,
  };
};

const getHomeMetricStorageKeys = (user: any) => {
  const scope = getUserStorageScope(user);
  return {
    homeRecovery: `homeRecovery:${scope}`,
    homeWorkoutProgress: `homeWorkoutProgress:${scope}`,
  };
};

const clampPercent = (value: unknown) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));

const readCachedPercent = (key: string, fallback: number) => {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return clampPercent(parsed);
  } catch {
    return fallback;
  }
};

const getExerciseName = (exercise: any) =>
  String(exercise?.exerciseName || exercise?.exercise_name || exercise?.name || '').trim();

const getExercisePlannedSets = (exercise: any) => {
  const raw = Number(
    exercise?.sets
    ?? exercise?.targetSets
    ?? exercise?.target_sets
    ?? exercise?.setCount
    ?? 0,
  );
  return Number.isFinite(raw) && raw > 0 ? raw : 1;
};

const isSetCompleted = (setRow: any) =>
  !!(
    setRow?.completed
    ?? setRow?.isCompleted
    ?? setRow?.done
    ?? false
  );

const parseWorkoutExercises = (raw: unknown) => {
  if (Array.isArray(raw)) return raw;

  if (typeof raw !== 'string' || !raw.trim()) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const parseTargetMuscles = (raw: unknown): string[] => {
  if (Array.isArray(raw)) {
    return raw
      .map((entry) => String(entry || '').trim())
      .filter(Boolean);
  }

  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return [];

    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed
          .map((entry) => String(entry || '').trim())
          .filter(Boolean);
      }
      if (typeof parsed === 'string' && parsed.trim()) return [parsed.trim()];
    } catch {
      return text
        .split(/[,;|]+/)
        .map((entry) => entry.trim())
        .filter(Boolean);
    }
  }

  return [];
};

const normalizeTodayWorkoutExercises = (raw: unknown) => {
  const exercises = parseWorkoutExercises(raw);

  return exercises
    .map((exercise: any) => ({
      ...exercise,
      exerciseName: String(
        exercise?.exerciseName
        || exercise?.exercise_name
        || exercise?.name
        || '',
      ).trim(),
      name: String(
        exercise?.name
        || exercise?.exerciseName
        || exercise?.exercise_name
        || '',
      ).trim(),
      targetMuscles: parseTargetMuscles(
        exercise?.targetMuscles
        ?? exercise?.muscleTargets
        ?? exercise?.muscles,
      ),
      muscleGroup: String(exercise?.muscleGroup || exercise?.muscle_group || '').trim(),
      sets: Number(
        exercise?.sets
        ?? exercise?.targetSets
        ?? exercise?.target_sets
        ?? 0,
      ) || 0,
      reps: String(
        exercise?.reps
        ?? exercise?.targetReps
        ?? exercise?.target_reps
        ?? '',
      ).trim(),
      rest: Number(
        exercise?.rest
        ?? exercise?.restSeconds
        ?? exercise?.rest_seconds
        ?? 0,
      ) || 0,
    }))
    .filter((exercise: any) => exercise.exerciseName || exercise.name);
};

const getWeekdayIndex = (value: unknown) => {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
    .slice(0, 3);

  const map: Record<string, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  };

  return Number.isInteger(map[normalized]) ? map[normalized] : null;
};

const resolveTodayWorkoutPayload = (programData: any, weeklyWorkouts: any[]) => {
  if (String(programData?.missedTodayWorkoutName || '').trim()) {
    return null;
  }

  const todayWorkout = programData?.todayWorkout || null;
  const normalizedWeeklyWorkouts = Array.isArray(weeklyWorkouts) ? weeklyWorkouts : [];
  const clientWeekdayIndex = new Date().getDay();
  const scheduleHasWeekdays = normalizedWeeklyWorkouts.some(
    (workout: any) => getWeekdayIndex(workout?.day_name) !== null,
  );
  const weeklyWorkoutByClientDay = normalizedWeeklyWorkouts.find(
    (workout: any) => getWeekdayIndex(workout?.day_name) === clientWeekdayIndex,
  ) || null;

  if (!weeklyWorkoutByClientDay && scheduleHasWeekdays) {
    return null;
  }

  const todayWorkoutWeekday = getWeekdayIndex(todayWorkout?.dayName);
  const canUseTodayPayload = !!(
    todayWorkout
    && (
      todayWorkoutWeekday === null
      || todayWorkoutWeekday === clientWeekdayIndex
      || !scheduleHasWeekdays
    )
  );

  const resolvedWorkout = weeklyWorkoutByClientDay || null;
  const weeklyExercises = normalizeTodayWorkoutExercises(resolvedWorkout?.exercises);
  const directExercises = canUseTodayPayload
    ? normalizeTodayWorkoutExercises(todayWorkout?.exercises)
    : [];
  const resolvedExercises = weeklyExercises.length >= directExercises.length
    ? weeklyExercises
    : directExercises;

  const workoutName = String(
    resolvedWorkout?.workout_name
    || (canUseTodayPayload ? todayWorkout?.name : '')
    || '',
  ).trim();

  if (!workoutName) return null;

  return {
    workout_name: workoutName,
    workout_type: String(
      resolvedWorkout?.workout_type
      || (canUseTodayPayload ? todayWorkout?.workoutType : '')
      || '',
    ).trim(),
    estimated_duration_minutes:
      Number(
        resolvedWorkout?.estimated_duration_minutes
        ?? (canUseTodayPayload ? (todayWorkout?.estimatedDurationMinutes ?? todayWorkout?.estimated_duration_minutes) : 0)
        ?? 0,
      ) || null,
    exercises: resolvedExercises,
  };
};

type WeekPlanWorkoutChoice = {
  key: string;
  workoutName: string;
  workoutType: string;
  estimatedDurationMinutes: number | null;
  exercises: any[];
  dayLabel: string;
  dayOrder: number;
};

interface HomeQuickActionButtonProps {
  label: string;
  Icon: LucideIcon;
  onClick: () => void;
  coachmarkTargetId?: string;
  isGirlsTheme?: boolean;
  tone?: 'lime' | 'amber' | 'sky' | 'rose';
  peekVariant?: 'default' | 'books' | 'gym' | 'nutrition';
}

function HomeQuickActionButton({ label, Icon: _Icon, onClick, coachmarkTargetId, isGirlsTheme = false, tone = 'lime', peekVariant = 'default' }: HomeQuickActionButtonProps) {
  const toneClasses = {
    lime: isGirlsTheme
      ? {
          peekLeft: 'bg-[#F5D2C4] text-[#E2B4BD]',
          peekMid: 'bg-[#CFECF3] text-[#6D9DAA]',
          peekRight: 'bg-[#D9C8F4] text-[#8B76C8]',
          front: 'border-[#E2B4BD]/45 bg-gradient-to-b from-[#FFF8F8] to-[#FFECEF]',
          before: 'bg-[#FFF8F8]',
          text: 'text-[#4A4A4A]',
          muted: 'text-[#A87884]',
        }
      : {
          peekLeft: 'bg-[#2a3a28] text-[#a6d96a]',
          peekMid: 'bg-[#342b1d] text-[#d39a32]',
          peekRight: 'bg-[#22303e] text-[#e8edf2]',
          front: 'border-white/10 bg-gradient-to-b from-[#182737] to-[#152231]',
          before: 'bg-[#182737]',
          text: 'text-[#f4f7fb]',
          muted: 'text-[#93a3b5]',
        },
    amber: isGirlsTheme
      ? {
          peekLeft: 'bg-[#FFE1C2] text-[#D89C57]',
          peekMid: 'bg-[#F4B7C6] text-[#C97998]',
          peekRight: 'bg-[#D8C2F2] text-[#8B76C8]',
          front: 'border-[#E2B4BD]/45 bg-gradient-to-b from-[#FFF8F8] to-[#FFECEF]',
          before: 'bg-[#FFF8F8]',
          text: 'text-[#4A4A4A]',
          muted: 'text-[#A87884]',
        }
      : {
          peekLeft: 'bg-[#332818] text-[#f6d26b]',
          peekMid: 'bg-[#2f2b1c] text-[#d39a32]',
          peekRight: 'bg-[#22303e] text-[#e8edf2]',
          front: 'border-white/10 bg-gradient-to-b from-[#182737] to-[#152231]',
          before: 'bg-[#182737]',
          text: 'text-[#f4f7fb]',
          muted: 'text-[#93a3b5]',
        },
    sky: isGirlsTheme
      ? {
          peekLeft: 'bg-[#CFECF3] text-[#6D9DAA]',
          peekMid: 'bg-[#D8C2F2] text-[#8B76C8]',
          peekRight: 'bg-[#F4B7C6] text-[#C97998]',
          front: 'border-[#E2B4BD]/45 bg-gradient-to-b from-[#FFF8F8] to-[#FFECEF]',
          before: 'bg-[#FFF8F8]',
          text: 'text-[#4A4A4A]',
          muted: 'text-[#A87884]',
        }
      : {
          peekLeft: 'bg-[#1e3444] text-[#8ac7ff]',
          peekMid: 'bg-[#262d42] text-[#a9a2ff]',
          peekRight: 'bg-[#22303e] text-[#e8edf2]',
          front: 'border-white/10 bg-gradient-to-b from-[#182737] to-[#152231]',
          before: 'bg-[#182737]',
          text: 'text-[#f4f7fb]',
          muted: 'text-[#93a3b5]',
        },
    rose: isGirlsTheme
      ? {
          peekLeft: 'bg-[#F9B2D7] text-[#D983AD]',
          peekMid: 'bg-[#CFECF3] text-[#6D9DAA]',
          peekRight: 'bg-[#FFE1C2] text-[#D89C57]',
          front: 'border-[#E2B4BD]/45 bg-gradient-to-b from-[#FFF8F8] to-[#FFECEF]',
          before: 'bg-[#FFF8F8]',
          text: 'text-[#4A4A4A]',
          muted: 'text-[#A87884]',
        }
      : {
          peekLeft: 'bg-[#3c202a] text-[#ff9ab0]',
          peekMid: 'bg-[#1f3940] text-[#85d7df]',
          peekRight: 'bg-[#342b1d] text-[#d39a32]',
          front: 'border-white/10 bg-gradient-to-b from-[#182737] to-[#152231]',
          before: 'bg-[#182737]',
          text: 'text-[#f4f7fb]',
          muted: 'text-[#93a3b5]',
        },
  }[tone];

  return (
    <button
      type="button"
      data-coachmark-target={coachmarkTargetId}
      onClick={onClick}
      className={`group relative h-[118px] w-full overflow-visible bg-transparent p-0 text-left transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${isGirlsTheme ? 'focus-visible:outline-[#F9B2D7]' : 'focus-visible:outline-accent'}`}
    >
      <span className="relative mx-auto block h-full w-full max-w-[142px]">
        <span className="absolute left-1/2 top-0 h-[58px] w-[116px] -translate-x-1/2" aria-hidden="true">
          <MiniPeekIcon className={`left-0 top-2.5 z-[1] -rotate-[7deg] ${toneClasses.peekLeft}`}>
            {peekVariant === 'books' ? <OpenBookIcon size={35} /> : peekVariant === 'gym' ? <GymMachineIcon size={34} /> : peekVariant === 'nutrition' ? <BananaIcon size={35} /> : <ControllerIcon size={34} />}
          </MiniPeekIcon>
          <MiniPeekIcon className={`left-[41px] top-[7px] z-[2] rotate-[5deg] ${toneClasses.peekMid}`}>
            {peekVariant === 'books' ? <SingleBookIcon size={34} /> : peekVariant === 'nutrition' ? <KcalFlameIcon size={34} /> : <CirclesThree weight="bold" size={21} />}
          </MiniPeekIcon>
          <MiniPeekIcon className={`left-[33px] top-0 z-[3] -rotate-1 ${toneClasses.peekRight}`}>
            {peekVariant === 'books' ? <BookStackIcon size={35} /> : <Barbell weight="bold" size={21} />}
          </MiniPeekIcon>
        </span>
        <span
          className={`absolute inset-x-0 bottom-0 h-[68px] rounded-b-2xl border px-3.5 pb-3 pt-[19px] shadow-[0_-6px_10px_rgba(0,0,0,0.22),0_10px_22px_rgba(0,0,0,0.16)] transition-all duration-200 group-hover:brightness-110 ${toneClasses.front}`}
        >
          <span className={`absolute inset-x-[-1px] -top-4 -z-[1] h-8 rounded-t-2xl ${toneClasses.before}`} aria-hidden="true" />
          <span className={`relative block truncate text-[14px] font-extrabold leading-none tracking-[0.01em] ${toneClasses.text}`}>
            {label}
          </span>
          <span className={`relative mt-[15px] block h-1 w-1 rounded-full ${isGirlsTheme ? 'bg-[#A87884]/50' : 'bg-white/45'}`} aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}

function MiniPeekIcon({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span
      className={`absolute flex h-[54px] w-[50px] items-start justify-center rounded-xl pt-[10px] shadow-[0_2px_6px_rgba(0,0,0,0.35)] ring-1 ring-white/5 transition-transform duration-200 group-hover:-translate-y-1 ${className}`}
    >
      {children}
    </span>
  );
}

function ControllerIcon({ size = 64 }: { size?: number }) {
  const gradientId = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 120 86"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="60" cy="79" rx="43" ry="5" fill="rgba(0,0,0,0.18)" />
      <path
        d="M24 13C14 16 9 31 6 50C4 64 7 75 16 78C24 81 29 73 34 62C37 56 41 53 48 53H72C79 53 83 56 86 62C91 73 96 81 104 78C113 75 116 64 114 50C111 31 106 16 96 13C87 10 78 16 72 22H48C42 16 33 10 24 13Z"
        fill={`url(#${gradientId})`}
      />
      <path d="M42 28H78L86 52H34L42 28Z" fill="#171D26" />
      <path d="M44 18H76L72 27H48L44 18Z" fill="#8BB8FF" />
      <circle cx="43" cy="55" r="11" fill="#202938" />
      <circle cx="43" cy="55" r="7" fill="#111722" />
      <circle cx="77" cy="55" r="11" fill="#202938" />
      <circle cx="77" cy="55" r="7" fill="#111722" />
      <rect x="22" y="37" width="7" height="22" rx="3" fill="#DDE5F2" stroke="#9AA6B8" />
      <rect x="15" y="44" width="22" height="7" rx="3" fill="#DDE5F2" stroke="#9AA6B8" />
      <circle cx="94" cy="38" r="5" fill="#E8EEF8" stroke="#9AA6B8" />
      <circle cx="103" cy="47" r="5" fill="#E8EEF8" stroke="#9AA6B8" />
      <circle cx="85" cy="47" r="5" fill="#E8EEF8" stroke="#9AA6B8" />
      <circle cx="94" cy="56" r="5" fill="#E8EEF8" stroke="#9AA6B8" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={`top-${i}`} cx={54 + i * 3} cy="43" r="1" fill="#0E141D" />
      ))}
      {[0, 1, 2].map((i) => (
        <circle key={`bottom-${i}`} cx={57 + i * 3} cy="47" r="1" fill="#0E141D" />
      ))}
      <defs>
        <linearGradient id={gradientId} x1="60" y1="10" x2="60" y2="80">
          <stop stopColor="#F5F8FF" />
          <stop offset="1" stopColor="#C8D1DE" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function GymMachineIcon({ size = 64 }: { size?: number }) {
  const towerGradientId = React.useId().replace(/:/g, '');
  const padGradientId = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 120 86"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="60" cy="79" rx="42" ry="5" fill="rgba(0,0,0,0.18)" />
      <path d="M28 74H91" stroke="#111722" strokeWidth="5" strokeLinecap="round" />
      <path d="M36 74C34 63 39 54 47 49" stroke="#111722" strokeWidth="5" strokeLinecap="round" />
      <path d="M35 21L47 13H61V73H35V21Z" fill={`url(#${towerGradientId})`} stroke="#0D1118" strokeWidth="3" strokeLinejoin="round" />
      <path d="M42 25H55M42 32H55M42 39H55" stroke="#2F3745" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
      <path d="M38 23H42V63H38V23Z" fill="#C84F4A" opacity="0.78" />
      <path d="M57 18H75V23H57V18Z" fill="#1B2430" />
      <path d="M74 21V68" stroke="#111722" strokeWidth="4" strokeLinecap="round" />
      <path d="M31 16L52 28H91" stroke="#111722" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M89 28V41" stroke="#111722" strokeWidth="4" strokeLinecap="round" />
      <path d="M82 42H96V51" stroke="#111722" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M74 21L101 17" stroke="#111722" strokeWidth="4" strokeLinecap="round" />
      <path d="M101 17L109 21" stroke="#111722" strokeWidth="4" strokeLinecap="round" />
      <path d="M52 30H69C75 30 80 35 80 41V45H58C54 45 52 42 52 38V30Z" fill="#202938" stroke="#0D1118" strokeWidth="3" />
      <rect x="52" y="42" width="18" height="29" rx="4" fill={`url(#${padGradientId})`} stroke="#111722" strokeWidth="3" transform="rotate(-4 52 42)" />
      <path d="M67 65H87" stroke="#111722" strokeWidth="5" strokeLinecap="round" />
      <path d="M86 65C91 60 94 61 96 66" stroke="#111722" strokeWidth="4" strokeLinecap="round" />
      <path d="M84 72H98" stroke="#111722" strokeWidth="4" strokeLinecap="round" />
      <circle cx="91" cy="63" r="3" fill="#DDE5F2" stroke="#111722" strokeWidth="2" />
      <path d="M31 74L22 79M86 74L100 79" stroke="#111722" strokeWidth="4" strokeLinecap="round" />
      <defs>
        <linearGradient id={towerGradientId} x1="35" y1="13" x2="62" y2="73">
          <stop stopColor="#2A313C" />
          <stop offset="1" stopColor="#0E131B" />
        </linearGradient>
        <linearGradient id={padGradientId} x1="61" y1="42" x2="61" y2="71">
          <stop stopColor="#6B7280" />
          <stop offset="1" stopColor="#343B49" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function SingleBookIcon({ size = 64 }: { size?: number }) {
  const coverGradientId = React.useId().replace(/:/g, '');
  const fruitGradientId = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 120 86"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="62" cy="74" rx="42" ry="6" fill="rgba(0,0,0,0.18)" />
      <path d="M21 28L70 12L104 31L55 49L21 28Z" fill={`url(#${coverGradientId})`} />
      <path d="M55 49L104 31V40L55 59V49Z" fill="#C9D2DC" />
      <path d="M21 28L55 49V59L21 38V28Z" fill="#151C25" />
      <path d="M26 29L70 15L97 31L54 46L26 29Z" fill="#121922" stroke="#2E3A46" strokeWidth="1.5" />
      <path d="M57 51L101 35" stroke="#8995A4" strokeWidth="1" opacity="0.55" />
      <path d="M57 55L99 39" stroke="#8995A4" strokeWidth="1" opacity="0.35" />
      <text x="36" y="28" fill="#E8EEF8" fontSize="6" fontWeight="700" transform="rotate(-17 36 28)">
        NUTRITION
      </text>
      {[
        [61, 30, 5, '#D93B2E'],
        [73, 32, 4, '#F4B13A'],
        [82, 30, 3, '#7DBA45'],
        [66, 39, 4, '#EE6B3B'],
        [77, 41, 5, '#C52E28'],
        [88, 38, 3, '#F0C84D'],
        [52, 36, 3, '#7DBA45'],
      ].map(([cx, cy, r, color], index) => (
        <circle key={index} cx={cx} cy={cy} r={r} fill={String(color)} stroke="#101720" strokeWidth="1" />
      ))}
      <circle cx="70" cy="35" r="13" fill={`url(#${fruitGradientId})`} opacity="0.25" />
      <defs>
        <linearGradient id={coverGradientId} x1="26" y1="18" x2="96" y2="45">
          <stop stopColor="#263342" />
          <stop offset="1" stopColor="#0C1219" />
        </linearGradient>
        <radialGradient id={fruitGradientId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(67 31) rotate(51.34) scale(17.8045 20.7299)">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function OpenBookIcon({ size = 64 }: { size?: number }) {
  const coverGradientId = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="60" cy="107" rx="39" ry="5" fill="rgba(0,0,0,0.16)" />
      <path d="M12 28L55 53V105L12 81V28Z" fill={`url(#${coverGradientId})`} stroke="#050505" strokeWidth="6" strokeLinejoin="round" />
      <path d="M108 28L65 53V105L108 81V28Z" fill={`url(#${coverGradientId})`} stroke="#050505" strokeWidth="6" strokeLinejoin="round" />
      <path d="M55 53C44 50 32 43 22 37L25 19C40 21 52 31 60 45C68 31 80 21 95 19L98 37C88 43 76 50 65 53H55Z" fill="#FFF8EC" stroke="#050505" strokeWidth="6" strokeLinejoin="round" />
      <path d="M60 45C55 30 45 17 33 10L29 29C40 34 50 42 55 53" fill="#FFF8EC" stroke="#050505" strokeWidth="6" strokeLinejoin="round" />
      <path d="M60 45C65 30 75 17 87 10L91 29C80 34 70 42 65 53" fill="#FFF8EC" stroke="#050505" strokeWidth="6" strokeLinejoin="round" />
      <path d="M55 53H65V106C62 107 58 107 55 106V53Z" fill="#F3A51C" stroke="#050505" strokeWidth="6" strokeLinejoin="round" />
      <path d="M64 54V106" stroke="#B86D08" strokeWidth="2" opacity="0.55" />
      <rect x="79" y="52" width="27" height="17" rx="2" transform="rotate(-27 79 52)" fill="#F8FBFF" stroke="#050505" strokeWidth="5" />
      <path d="M18 34V78" stroke="#FFD071" strokeWidth="3" opacity="0.75" />
      <path d="M24 38V82" stroke="#FFD071" strokeWidth="2" opacity="0.45" />
      <path d="M60 67V87" stroke="#050505" strokeWidth="5" strokeLinecap="round" />
      <path d="M60 96V100" stroke="#050505" strokeWidth="5" strokeLinecap="round" />
      <defs>
        <linearGradient id={coverGradientId} x1="12" y1="28" x2="108" y2="105">
          <stop stopColor="#FFC247" />
          <stop offset="1" stopColor="#F0A018" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function BananaIcon({ size = 64 }: { size?: number }) {
  const peelGradientId = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 120 86"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="58" cy="76" rx="41" ry="5" fill="rgba(0,0,0,0.15)" />
      <path
        d="M16 55C36 70 69 73 95 46C104 37 110 26 111 16C111 13 107 11 105 14C94 29 84 41 67 49C47 58 31 58 18 49C14 46 11 52 16 55Z"
        fill={`url(#${peelGradientId})`}
        stroke="#9A6A08"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M18 49C35 59 55 59 75 47C87 40 96 30 105 15"
        stroke="#FFE07A"
        strokeWidth="7"
        strokeLinecap="round"
        opacity="0.75"
      />
      <path d="M14 51C12 46 15 42 20 44L24 49C21 52 18 53 14 51Z" fill="#5A3A16" />
      <path d="M105 13C109 8 115 9 116 14C113 17 111 18 108 18Z" fill="#6B4A24" />
      <path d="M31 58C49 65 72 59 89 42" stroke="#D99A16" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <circle cx="29" cy="54" r="1.4" fill="#8A5B09" opacity="0.7" />
      <circle cx="41" cy="61" r="1" fill="#8A5B09" opacity="0.55" />
      <circle cx="84" cy="42" r="1.1" fill="#8A5B09" opacity="0.5" />
      <defs>
        <linearGradient id={peelGradientId} x1="17" y1="59" x2="111" y2="14">
          <stop stopColor="#F7B51E" />
          <stop offset="0.52" stopColor="#FFD759" />
          <stop offset="1" stopColor="#F4B329" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function KcalFlameIcon({ size = 64 }: { size?: number }) {
  const flameGradientId = React.useId().replace(/:/g, '');
  const coreGradientId = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="60" cy="106" rx="34" ry="5" fill="rgba(0,0,0,0.14)" />
      <path
        d="M59 108C35 103 21 85 25 63C28 45 42 39 46 22C47 16 55 15 59 20C70 34 77 45 77 61C83 54 86 44 86 34C86 28 94 27 98 33C111 52 109 78 95 94C87 103 75 109 59 108Z"
        fill={`url(#${flameGradientId})`}
      />
      <path
        d="M33 82C24 65 30 50 44 42C42 52 38 60 43 69C46 55 55 46 66 42C61 57 70 61 76 70C82 64 85 57 85 48C96 66 93 93 69 103C55 109 41 99 33 82Z"
        fill="#FFE57D"
        opacity="0.72"
      />
      <circle cx="61" cy="73" r="29" fill={`url(#${coreGradientId})`} />
      <text x="60" y="82" textAnchor="middle" fill="#F8FBFF" fontSize="25" fontWeight="900" fontFamily="Arial, sans-serif">
        kcal
      </text>
      <defs>
        <linearGradient id={flameGradientId} x1="25" y1="18" x2="103" y2="104">
          <stop stopColor="#FFF3A3" />
          <stop offset="0.48" stopColor="#FFD75B" />
          <stop offset="1" stopColor="#FF9E1B" />
        </linearGradient>
        <linearGradient id={coreGradientId} x1="32" y1="52" x2="91" y2="96">
          <stop stopColor="#FF5E83" />
          <stop offset="1" stopColor="#FF3F67" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function BookStackIcon({ size = 64 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 120 86"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="60" cy="76" rx="45" ry="5" fill="rgba(0,0,0,0.16)" />
      <BookLayer x={18} y={55} width={82} color="#2D8BEA" />
      <BookLayer x={22} y={44} width={74} color="#24A148" />
      <BookLayer x={16} y={34} width={80} color="#D7292F" />
      <BookLayer x={25} y={24} width={66} color="#A45BC7" />
      <BookLayer x={31} y={14} width={58} color="#F28C18" />
      <BookLayer x={39} y={5} width={46} color="#3BBED0" />
    </svg>
  );
}

function BookLayer({ x, y, width, color }: { x: number; y: number; width: number; color: string }) {
  const height = 12;
  const right = x + width;

  return (
    <g>
      <path d={`M${x} ${y}H${right - 7}C${right - 2} ${y} ${right} ${y + 2} ${right} ${y + 5}V${y + height - 2}H${x + 5}C${x + 1} ${y + height - 2} ${x - 1} ${y + height - 4} ${x} ${y + height - 8}V${y}Z`} fill={color} />
      <path d={`M${x + 5} ${y + 4}H${right}V${y + height + 2}H${x + 5}C${x + 1} ${y + height + 2} ${x - 1} ${y + height} ${x} ${y + height - 4}C${x + 1} ${y + 6} ${x + 2} ${y + 4} ${x + 5} ${y + 4}Z`} fill="#EEF3F8" />
      <path d={`M${x + 8} ${y + 7}H${right - 4}M${x + 8} ${y + 10}H${right - 7}`} stroke="#BAC4CF" strokeWidth="1" opacity="0.65" />
      <path d={`M${x + 2} ${y + 1}H${right - 6}C${right - 2} ${y + 1} ${right} ${y + 3} ${right} ${y + 6}`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
    </g>
  );
}

function RunoCardPreview({ isGirlsTheme = false }: { isGirlsTheme?: boolean }) {
  return (
    <div className="pointer-events-none absolute right-2 top-1/2 z-10 -translate-y-1/2 sm:right-4" aria-hidden="true">
      <div className={`relative h-[148px] w-[94px] rotate-[8deg] rounded-[18px] bg-[#fffffd] p-2 ring-1 ring-black/10 transition-transform duration-300 group-hover:rotate-[3deg] group-hover:scale-105 sm:h-[168px] sm:w-[108px] ${isGirlsTheme ? 'shadow-[0_22px_34px_rgba(226,180,189,0.30)]' : 'shadow-[0_22px_34px_rgba(0,0,0,0.34)]'}`}>
        <div className={`relative h-full w-full overflow-hidden rounded-[14px] ${isGirlsTheme ? 'bg-[#4A4A4A]' : 'bg-[#191f1f]'}`}>
          <div className={`absolute inset-0 rounded-full ${isGirlsTheme ? 'bg-[#F9B2D7]' : 'bg-[#cb0323]'} [transform:scale(0.9)_skewX(-22deg)]`} />
          <div className={isGirlsTheme ? 'absolute inset-0 bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,0.30),transparent_16%),radial-gradient(circle_at_82%_78%,rgba(207,236,243,0.34),transparent_18%)]' : 'absolute inset-0 bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,0.22),transparent_16%),radial-gradient(circle_at_82%_78%,rgba(228,199,19,0.18),transparent_18%)]'} />
          <div className={`absolute left-2 top-2 text-[13px] font-black leading-none ${isGirlsTheme ? 'text-[#CFECF3] [text-shadow:1px_1px_#fffffd,2px_2px_#795E67]' : 'text-[#e4c713] [text-shadow:1px_1px_#fffffd,2px_2px_#191f1f]'}`}>
            R
          </div>
          <div className={`absolute bottom-2 right-2 rotate-180 text-[13px] font-black leading-none ${isGirlsTheme ? 'text-[#CFECF3] [text-shadow:1px_1px_#fffffd,2px_2px_#795E67]' : 'text-[#e4c713] [text-shadow:1px_1px_#fffffd,2px_2px_#191f1f]'}`}>
            R
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={`-rotate-12 text-[29px] font-black tracking-[-0.06em] sm:text-[34px] ${isGirlsTheme ? 'text-[#CFECF3] [text-shadow:2px_2px_#fffffd,4px_4px_#795E67]' : 'text-[#e4c713] [text-shadow:2px_2px_#fffffd,4px_4px_#191f1f]'}`}>
              RUNO
            </div>
          </div>
        </div>
      </div>
      <div className={`absolute -bottom-7 left-4 h-10 w-24 rounded-full blur-xl ${isGirlsTheme ? 'bg-[#E2B4BD]/35' : 'bg-black/35'}`} />
    </div>
  );
}

interface RepyGamesLibraryProps {
  onBack: () => void;
  onOpenRuno: () => void;
  isGirlsTheme?: boolean;
}

function RepyGamesLibrary({ onBack, onOpenRuno, isGirlsTheme = false }: RepyGamesLibraryProps) {
  const pageClassName = isGirlsTheme
    ? '-mx-4 min-h-[calc(100dvh-1rem)] bg-[radial-gradient(circle_at_top_left,rgba(249,178,215,0.22),transparent_34%),radial-gradient(circle_at_85%_10%,rgba(207,236,243,0.32),transparent_30%),linear-gradient(180deg,#FFF5F5_0%,#F7D6D0_52%,#FFF5F5_100%)] px-4 pb-24 pt-4 text-[#4A4A4A] sm:-mx-6 sm:px-6'
    : 'min-h-screen pb-24 pt-4 text-text-primary';
  const backButtonClassName = isGirlsTheme
    ? 'flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2B4BD]/55 bg-white/72 text-[#A87884] shadow-[0_10px_24px_rgba(226,180,189,0.16)] transition-colors hover:border-[#F9B2D7]/75 hover:text-[#4A4A4A]'
    : 'surface-glass flex h-10 w-10 items-center justify-center rounded-xl text-text-primary transition-colors hover:border-accent/40';
  const cardClassName = isGirlsTheme
    ? 'group relative min-h-[190px] overflow-hidden rounded-[26px] border border-[#E2B4BD]/60 bg-white/[0.78] p-4 text-left shadow-[0_20px_48px_rgba(226,180,189,0.22)] ring-1 ring-white/60 transition-all duration-300 hover:-translate-y-1 hover:border-[#F9B2D7]/80'
    : 'group relative min-h-[190px] overflow-hidden rounded-[26px] border border-white/10 bg-[#07101f] p-4 text-left shadow-[0_18px_44px_rgba(0,0,0,0.28)] ring-1 ring-white/[0.04] transition-all duration-300 hover:-translate-y-1 hover:border-accent/35';

  return (
    <div className={pageClassName}>
      <div className="mb-6 flex items-center gap-4">
        <button type="button" onClick={onBack} className={backButtonClassName} aria-label="Back">
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h1 className={`text-xl font-semibold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-text-primary'}`}>RepyGames</h1>
          <p className={`mt-1 text-xs ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>Choose a game</p>
        </div>
      </div>

      <button type="button" onClick={onOpenRuno} className={cardClassName}>
        <div
          className={isGirlsTheme
            ? 'absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(249,178,215,0.38),transparent_30%),radial-gradient(circle_at_88%_14%,rgba(207,236,243,0.52),transparent_32%),linear-gradient(135deg,rgba(255,245,245,0.88),rgba(247,214,208,0.54))]'
            : 'absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(205,255,88,0.18),transparent_30%),radial-gradient(circle_at_88%_14%,rgba(59,130,246,0.18),transparent_30%),linear-gradient(135deg,#0d1726,#111b2a_58%,#07101f)]'}
          aria-hidden="true"
        />
        <RunoCardPreview isGirlsTheme={isGirlsTheme} />
        <div className="relative z-10 max-w-[70%]">
          <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${isGirlsTheme ? 'bg-white/70 text-[#A87884]' : 'bg-accent/12 text-accent'}`}>
            <Gamepad2 size={22} aria-hidden="true" />
          </span>
          <div className={`mt-5 text-4xl font-electrolize font-bold leading-none ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>
            Runo
          </div>
          <div className={`mt-2 text-sm font-medium ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>
            Uno-style card battle
          </div>
          <div className={`mt-5 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${isGirlsTheme ? 'bg-[#F9B2D7]/35 text-[#4A4A4A]' : 'bg-white/10 text-text-primary'}`}>
            Play
            <ChevronRight size={14} aria-hidden="true" />
          </div>
        </div>
      </button>
    </div>
  );
}

type RepyGameFriend = {
  userId: number;
  displayName: string;
  username?: string;
  profileImage?: string | null;
};

type RepyGameParticipant = {
  participantId: number;
  userId: number;
  name: string;
  username?: string;
  profilePicture?: string | null;
  role: 'host' | 'player' | string;
  inviteStatus: 'pending' | 'accepted' | 'declined' | 'expired' | string;
  status?: string;
  livesRemaining?: number;
  isViewer?: boolean;
};

type RepyGameCard = {
  id: string;
  type: string;
  category: string;
  title: string;
  exercise?: string | null;
  value?: number;
  mode?: string | null;
  effect?: string | null;
  label?: string;
};

type RepyGameGameplay = {
  phase: string;
  currentPlayerUserId?: number | null;
  currentPlayerName?: string;
  direction?: number;
  round?: number;
  drawCount?: number;
  currentCard?: RepyGameCard | null;
  currentChallenge?: any;
  lastResult?: any;
  strikes?: Record<string, number>;
};

type RepyGameLobby = {
  gameId: number;
  title: string;
  status: string;
  hostUserId: number;
  hostName: string;
  viewerRole?: string | null;
  viewerInviteStatus?: string | null;
  participants: RepyGameParticipant[];
  totalPlayers: number;
  acceptedCount: number;
  pendingCount: number;
  declinedCount: number;
  allReady: boolean;
  gameplay?: RepyGameGameplay;
};

const getInitials = (name: string) => {
  const parts = String(name || 'P').trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || 'P').toUpperCase() + (parts[1]?.[0] || '').toUpperCase();
};

function RepyGameAvatar({
  name,
  src,
  isGirlsTheme = false,
}: {
  name: string;
  src?: string | null;
  isGirlsTheme?: boolean;
}) {
  return (
    <div className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border text-sm font-bold ${isGirlsTheme ? 'border-[#E2B4BD]/50 bg-white/70 text-[#A87884]' : 'border-white/10 bg-white/10 text-accent'}`}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : getInitials(name)}
    </div>
  );
}

function RepyGamePlayerSelection({
  currentUser,
  onBack,
  onGameCreated,
  isGirlsTheme = false,
}: {
  currentUser: any;
  onBack: () => void;
  onGameCreated: (game: RepyGameLobby) => void;
  isGirlsTheme?: boolean;
}) {
  const [friends, setFriends] = useState<RepyGameFriend[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const hostName = String(currentUser?.name || 'You').trim() || 'You';
  const totalPlayers = selectedIds.length + 1;
  const canInvite = selectedIds.length >= 1 && selectedIds.length <= 4 && !creating;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.getRepyGameFriends()
      .then((response: any) => {
        if (cancelled) return;
        setFriends(Array.isArray(response?.friends) ? response.friends : []);
      })
      .catch((requestError) => {
        if (cancelled) return;
        setError(requestError instanceof Error ? requestError.message : 'Failed to load friends.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredFriends = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return friends;
    return friends.filter((friend) => (
      friend.displayName.toLowerCase().includes(query)
      || String(friend.username || '').toLowerCase().includes(query)
    ));
  }, [friends, search]);

  const toggleFriend = (friendId: number) => {
    setFeedback('');
    setSelectedIds((current) => {
      if (current.includes(friendId)) return current.filter((id) => id !== friendId);
      if (current.length >= 4) {
        setFeedback('Maximum 5 players per game.');
        return current;
      }
      return [...current, friendId];
    });
  };

  const handleInvite = async () => {
    if (!canInvite) return;
    setCreating(true);
    setError('');
    try {
      const response: any = await api.createRepyGame({
        gameType: 'last_rep_standing',
        invitedUserIds: selectedIds,
      });
      if (response?.game) {
        onGameCreated(response.game as RepyGameLobby);
      }
    } catch (requestError) {
      const activeGameId = Number((requestError as { data?: { gameId?: number } })?.data?.gameId || 0);
      if (activeGameId > 0) {
        try {
          const response: any = await api.getRepyGame(activeGameId);
          if (response?.game) {
            onGameCreated(response.game as RepyGameLobby);
            return;
          }
        } catch {
          // Fall through to the original API error so the user still gets feedback.
        }
      }
      setError(requestError instanceof Error ? requestError.message : 'Failed to invite players.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className={isGirlsTheme ? '-mx-4 min-h-[calc(100dvh-1rem)] bg-[#FFF5F5] px-4 pb-24 pt-4 text-[#4A4A4A] sm:-mx-6 sm:px-6' : 'min-h-screen pb-24 pt-4 text-text-primary'}>
      <div className="mb-6 flex items-center gap-4">
        <button type="button" onClick={onBack} className={isGirlsTheme ? 'flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2B4BD]/55 bg-white/72 text-[#A87884]' : 'surface-glass flex h-10 w-10 items-center justify-center rounded-xl text-text-primary'}>
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <div>
          <h1 className="text-xl font-semibold">Last Rep Standing</h1>
          <p className={isGirlsTheme ? 'mt-1 text-xs text-[#795E67]' : 'mt-1 text-xs text-text-secondary'}>Pick 1-4 friends to join you.</p>
        </div>
      </div>

      <div className={isGirlsTheme ? 'rounded-3xl border border-[#E2B4BD]/50 bg-white/75 p-4' : 'rounded-3xl border border-white/10 bg-card p-4'}>
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm font-semibold">Your team</div>
          <div className={isGirlsTheme ? 'rounded-full bg-[#F9B2D7]/30 px-3 py-1 text-xs font-bold text-[#4A4A4A]' : 'rounded-full bg-accent/12 px-3 py-1 text-xs font-bold text-accent'}>
            {totalPlayers} / 5 players
          </div>
        </div>
        <div className={isGirlsTheme ? 'flex items-center gap-3 rounded-2xl border border-[#E2B4BD]/45 bg-white/65 p-3' : 'flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3'}>
          <RepyGameAvatar name={hostName} src={currentUser?.profile_picture || currentUser?.profilePicture} isGirlsTheme={isGirlsTheme} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{hostName}</div>
            <div className={isGirlsTheme ? 'text-[11px] font-bold uppercase text-[#A87884]' : 'text-[11px] font-bold uppercase text-accent'}>You - Host</div>
          </div>
          <Crown size={18} className={isGirlsTheme ? 'text-[#A87884]' : 'text-accent'} />
        </div>
      </div>

      <div className="relative mt-5">
        <Search size={17} className={isGirlsTheme ? 'absolute left-4 top-1/2 -translate-y-1/2 text-[#A87884]' : 'absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary'} />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search friends..."
          className={isGirlsTheme ? 'w-full rounded-2xl border border-[#E2B4BD]/45 bg-white/75 py-3.5 pl-11 pr-4 text-sm text-[#4A4A4A] outline-none' : 'surface-glass w-full rounded-2xl border border-white/15 py-3.5 pl-11 pr-4 text-sm text-text-primary outline-none'}
        />
      </div>

      {error ? <div className={isGirlsTheme ? 'mt-4 rounded-2xl border border-rose-300/55 bg-rose-50/80 p-3 text-sm text-rose-600' : 'mt-4 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-200'}>{error}</div> : null}
      {feedback ? <div className={isGirlsTheme ? 'mt-4 rounded-2xl border border-[#E2B4BD]/55 bg-white/72 p-3 text-sm text-[#A87884]' : 'mt-4 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-200'}>{feedback}</div> : null}

      <div className="mt-5 space-y-3">
        <div className={isGirlsTheme ? 'text-xs font-bold uppercase tracking-[0.14em] text-[#A87884]' : 'text-xs font-bold uppercase tracking-[0.14em] text-text-secondary'}>Friends</div>
        {loading ? (
          <div className={`flex items-center gap-2 text-sm ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}><LoaderCircle size={16} className="animate-spin" /> Loading friends...</div>
        ) : filteredFriends.length ? filteredFriends.map((friend) => {
          const selected = selectedIds.includes(friend.userId);
          return (
            <button
              key={friend.userId}
              type="button"
              onClick={() => toggleFriend(friend.userId)}
              className={isGirlsTheme
                ? `flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${selected ? 'border-[#F9B2D7] bg-[#F9B2D7]/22' : 'border-[#E2B4BD]/45 bg-white/70'}`
                : `flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${selected ? 'border-accent/45 bg-accent/10' : 'border-white/10 bg-card hover:bg-white/5'}`}
            >
              <RepyGameAvatar name={friend.displayName} src={friend.profileImage} isGirlsTheme={isGirlsTheme} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{friend.displayName}</div>
                <div className={isGirlsTheme ? 'truncate text-xs text-[#795E67]' : 'truncate text-xs text-text-secondary'}>
                  {friend.username ? `@${friend.username}` : 'Friend'}
                </div>
              </div>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full border ${selected ? (isGirlsTheme ? 'border-[#F9B2D7] bg-[#F9B2D7] text-[#4A4A4A]' : 'border-accent bg-accent text-black') : 'border-white/20 text-text-tertiary'}`}>
                {selected ? <Check size={16} /> : null}
              </span>
            </button>
          );
        }) : (
          <div className={isGirlsTheme ? 'rounded-2xl border border-[#E2B4BD]/45 bg-white/70 p-4 text-sm text-[#795E67]' : 'surface-card rounded-2xl border border-white/10 p-4 text-sm text-text-secondary'}>
            No friends found
          </div>
        )}
      </div>

      <div className={isGirlsTheme ? 'fixed inset-x-0 bottom-0 z-40 mx-auto max-w-7xl bg-gradient-to-t from-[#FFF5F5] via-[#FFF5F5]/95 to-transparent px-4 pb-4 pt-8 sm:px-6' : 'fixed inset-x-0 bottom-0 z-40 mx-auto max-w-7xl bg-gradient-to-t from-background via-background/95 to-transparent px-4 pb-4 pt-8 sm:px-6'}>
        <button
          type="button"
          disabled={!canInvite}
          onClick={() => void handleInvite()}
          className={isGirlsTheme
            ? 'min-h-12 w-full rounded-2xl bg-[#E2B4BD] px-4 text-sm font-bold text-[#4A4A4A] disabled:opacity-50'
            : 'min-h-12 w-full rounded-2xl bg-accent px-4 text-sm font-bold text-black disabled:opacity-50'}
        >
          {creating ? 'Inviting players...' : selectedIds.length ? `Invite ${selectedIds.length} player${selectedIds.length === 1 ? '' : 's'}` : 'Select at least 1 friend'}
        </button>
      </div>
    </div>
  );
}

const getRepyGameLives = (participant: RepyGameParticipant) => {
  const lives = Math.max(0, Number(participant.livesRemaining || 0));
  if (participant.status === 'eliminated' || lives <= 0) return '☠';
  return '♥'.repeat(lives);
};

function RepyGamePlayingCard({
  card,
  revealed,
  pending,
  disabled,
  onClick,
  isGirlsTheme = false,
}: {
  card?: RepyGameCard | null;
  revealed: boolean;
  pending: boolean;
  disabled: boolean;
  onClick: () => void;
  isGirlsTheme?: boolean;
}) {
  const cardTitle = String(card?.title || 'REPY');
  const cardValue = Number(card?.value || 0);
  const cardLabel = String(card?.label || (card?.effect ? 'SPECIAL CARD' : 'TAP TO DRAW'));
  const frontTone = card?.type === 'special'
    ? isGirlsTheme
      ? 'from-[#F9B2D7] via-[#E2B4BD] to-[#CFECF3]'
      : 'from-[#101820] via-[#17253A] to-[#07101F]'
    : card?.category === 'gold'
      ? isGirlsTheme
        ? 'from-[#FFF5F5] via-[#F9B2D7] to-[#E2B4BD]'
        : 'from-[#F4D35E] via-[#C59720] to-[#5C3B00]'
      : isGirlsTheme
        ? 'from-[#F9B2D7] via-[#E2B4BD] to-[#A87884]'
        : 'from-[#CB0323] via-[#B80524] to-[#6D0013]';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group relative mx-auto block h-[300px] w-[190px] touch-manipulation outline-none [perspective:900px] disabled:cursor-default"
      aria-label={revealed ? cardLabel : 'Tap to draw RepyGames card'}
    >
      <div
        className={`absolute inset-0 rounded-[1.25rem] transition-transform duration-700 [transform-style:preserve-3d] ${revealed ? '[transform:rotateY(180deg)]' : '[transform:rotateY(0deg)]'} ${pending ? '-translate-y-2 scale-[1.03]' : ''}`}
      >
        <div className={`absolute inset-0 overflow-hidden rounded-[1.25rem] bg-[#FFFFFD] p-2 [backface-visibility:hidden] ${isGirlsTheme ? 'shadow-[0_22px_45px_rgba(226,180,189,0.28)]' : 'shadow-[0_22px_45px_rgba(0,0,0,0.35)]'}`}>
          <div className={`relative flex h-full items-center justify-center overflow-hidden rounded-[1rem] ${isGirlsTheme ? 'bg-[#4A4A4A]' : 'bg-[#191F1F]'}`}>
            <div className={`absolute inset-0 m-auto h-[82%] w-[96%] -skew-x-[22deg] rounded-full ${isGirlsTheme ? 'bg-[#F9B2D7]' : 'bg-[#CB0323]'}`} />
            <div className={`relative -rotate-12 text-center font-electrolize text-[42px] font-black leading-[0.9] ${isGirlsTheme ? 'text-[#CFECF3] [text-shadow:2px_2px_0_#FFFFFD,-5px_5px_0_#795E67]' : 'text-[#E4C713] [text-shadow:2px_2px_0_#F1E8AD,-5px_5px_0_#191F1F]'}`}>
              REPY<br />GAMES
            </div>
          </div>
        </div>
        <div className={`absolute inset-0 overflow-hidden rounded-[1.25rem] bg-[#FFFFFD] p-2 [backface-visibility:hidden] [transform:rotateY(180deg)] ${isGirlsTheme ? 'shadow-[0_22px_45px_rgba(226,180,189,0.28)]' : 'shadow-[0_22px_45px_rgba(0,0,0,0.35)]'}`}>
          <div className={`relative flex h-full flex-col items-center justify-between overflow-hidden rounded-[1rem] bg-gradient-to-br ${frontTone} p-4 ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>
            <div className={`absolute inset-3 -skew-x-[20deg] rounded-full border-[10px] opacity-95 ${isGirlsTheme ? 'border-white/90' : 'border-white/95'}`} />
            <div className="relative z-10 flex w-full items-center justify-between text-sm font-black uppercase">
              <span>{cardTitle}</span>
              {cardValue ? <span>{cardValue}</span> : <span>{card?.effect === 'reverse' ? 'REV' : card?.effect === 'skip' ? 'SKIP' : ''}</span>}
            </div>
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center text-center">
              <div className="text-[64px] font-black leading-none">{cardValue || (card?.effect === 'reverse' ? '↻' : '⏭')}</div>
              <div className="mt-3 text-2xl font-black uppercase tracking-wide">{cardTitle}</div>
              <div className={isGirlsTheme ? 'mt-1 text-sm font-bold uppercase text-[#795E67]' : 'mt-1 text-sm font-bold uppercase text-white/80'}>{cardLabel}</div>
            </div>
            <div className="relative z-10 w-full text-right text-xs font-black uppercase opacity-80">RepyGames</div>
          </div>
        </div>
      </div>
      {!revealed ? (
        <div className={`absolute -bottom-12 left-1/2 w-max -translate-x-1/2 text-xs font-black uppercase tracking-[0.22em] ${isGirlsTheme ? 'text-[#A87884]' : 'text-accent'}`}>
          {pending ? 'Drawing...' : 'Tap to draw'}
        </div>
      ) : null}
    </button>
  );
}

function RepyGameTable({
  game,
  isHost,
  onGameUpdate,
  isGirlsTheme = false,
}: {
  game: RepyGameLobby;
  isHost: boolean;
  onGameUpdate: (game: RepyGameLobby) => void;
  isGirlsTheme?: boolean;
}) {
  const [cardState, setCardState] = useState<'idle' | 'draw_requested' | 'card_revealing' | 'challenge_active' | 'challenge_resolving'>(
    game.gameplay?.currentCard ? 'challenge_active' : 'idle',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const gameplay = game.gameplay || { phase: 'awaiting_draw' };
  const currentPlayer = game.participants.find((participant) => participant.userId === Number(gameplay.currentPlayerUserId || 0));
  const currentCard = gameplay.currentCard || null;
  const isCardActive = Boolean(currentCard);
  const canDraw = isHost && gameplay.phase === 'awaiting_draw' && !isCardActive && cardState === 'idle';
  const isExerciseCard = currentCard?.type === 'challenge';

  useEffect(() => {
    if (gameplay.currentCard) {
      setCardState((current) => current === 'draw_requested' || current === 'card_revealing' ? current : 'challenge_active');
    } else {
      setCardState('idle');
    }
  }, [gameplay.currentCard?.id, gameplay.phase, gameplay.currentPlayerUserId]);

  const drawCard = async () => {
    if (!canDraw) return;
    setError('');
    setCardState('draw_requested');
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 150));
      const response: any = await api.drawRepyGameCard(game.gameId);
      if (response?.game) onGameUpdate(response.game as RepyGameLobby);
      setCardState('card_revealing');
      window.setTimeout(() => setCardState('challenge_active'), 760);
    } catch (requestError) {
      setCardState('idle');
      setError(requestError instanceof Error ? requestError.message : 'Failed to draw card.');
    }
  };

  const resolveCard = async (result: 'completed' | 'failed' | 'continue') => {
    if (!isHost || !currentCard) return;
    setBusy(result);
    setError('');
    setCardState('challenge_resolving');
    try {
      const response: any = await api.resolveRepyGameCard(game.gameId, result);
      if (response?.game) onGameUpdate(response.game as RepyGameLobby);
      window.setTimeout(() => setCardState('idle'), 500);
    } catch (requestError) {
      setCardState('challenge_active');
      setError(requestError instanceof Error ? requestError.message : 'Failed to resolve card.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className={isGirlsTheme ? 'relative -mx-4 min-h-[calc(100dvh-1rem)] overflow-hidden bg-[#FFF5F5] px-4 pb-8 pt-2 text-[#4A4A4A] sm:-mx-6 sm:px-6' : 'relative -mx-4 min-h-[calc(100dvh-1rem)] overflow-hidden bg-[#07101F] px-4 pb-8 pt-2 text-white sm:-mx-6 sm:px-6'}>
      <div className={isGirlsTheme ? 'absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(249,178,215,0.30),transparent_30%),radial-gradient(circle_at_82%_8%,rgba(226,180,189,0.28),transparent_28%)]' : 'absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(205,255,88,0.16),transparent_30%),radial-gradient(circle_at_88%_14%,rgba(59,130,246,0.16),transparent_30%)]'} aria-hidden="true" />
      <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-3rem)] max-w-md flex-col">
        <div className="flex items-center justify-between py-3">
          <div className="font-electrolize text-lg font-black">RepyGames</div>
          <div className={isGirlsTheme ? 'rounded-full bg-white/70 px-3 py-1 text-xs font-black text-[#A87884]' : 'rounded-full bg-white/10 px-3 py-1 text-xs font-black text-accent'}>
            R{gameplay.round || 1}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3">
          {game.participants.map((participant) => {
            const active = participant.userId === Number(gameplay.currentPlayerUserId || 0);
            return (
              <div key={participant.userId} className={`min-w-[84px] rounded-2xl border px-3 py-2 text-center ${active ? (isGirlsTheme ? 'border-[#F9B2D7] bg-white text-[#4A4A4A]' : 'border-accent bg-accent/12 text-white') : (isGirlsTheme ? 'border-[#E2B4BD]/45 bg-white/60' : 'border-white/10 bg-white/5')}`}>
                <div className="truncate text-xs font-black">{participant.name.split(' ')[0]}</div>
                <div className={`mt-1 text-xs font-black ${participant.status === 'eliminated' ? (isGirlsTheme ? 'text-rose-500' : 'text-rose-300') : ''}`}>{getRepyGameLives(participant)}</div>
                {gameplay.strikes?.[String(participant.userId)] ? <div className={`mt-0.5 text-[10px] font-bold ${isGirlsTheme ? 'text-[#A87884]' : 'text-amber-300'}`}>S{gameplay.strikes[String(participant.userId)]}</div> : null}
              </div>
            );
          })}
        </div>

        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <div className={isGirlsTheme ? 'text-xs font-black uppercase tracking-[0.22em] text-[#A87884]' : 'text-xs font-black uppercase tracking-[0.22em] text-accent'}>
            {currentPlayer?.name || gameplay.currentPlayerName || 'Player'}
          </div>
          <div className="mt-2 text-3xl font-black uppercase leading-tight">
            {isCardActive ? (isExerciseCard ? currentCard?.label : currentCard?.title) : `${currentPlayer?.name || 'Player'}'s turn`}
          </div>
          <div className={isGirlsTheme ? 'mt-2 text-sm font-semibold text-[#795E67]' : 'mt-2 text-sm font-semibold text-white/65'}>
            {isHost ? (isCardActive ? 'Resolve the card on this phone' : `${currentPlayer?.name || 'Player'}, pick your card`) : `Use ${game.hostName}'s phone`}
          </div>

          <div className="mt-10">
            <RepyGamePlayingCard
              card={currentCard}
              revealed={isCardActive && cardState !== 'draw_requested'}
              pending={cardState === 'draw_requested'}
              disabled={!canDraw}
              onClick={() => void drawCard()}
              isGirlsTheme={isGirlsTheme}
            />
          </div>

          {gameplay.lastResult && !isCardActive ? (
            <div className={`mt-16 rounded-2xl px-4 py-3 text-sm font-black uppercase ${isGirlsTheme ? 'bg-white/70 text-[#A87884]' : 'bg-white/10 text-accent'}`}>
              {gameplay.lastResult.label || gameplay.lastResult.result}
            </div>
          ) : null}

          {error ? <div className={isGirlsTheme ? 'mt-16 rounded-2xl border border-rose-300/55 bg-rose-50/85 px-4 py-3 text-sm text-rose-600' : 'mt-16 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200'}>{error}</div> : null}
        </div>

        {isHost && isCardActive && cardState === 'challenge_active' ? (
          <div className="grid grid-cols-2 gap-3 pb-3">
            {isExerciseCard ? (
              <>
                <button type="button" disabled={Boolean(busy)} onClick={() => void resolveCard('completed')} className={isGirlsTheme ? 'min-h-12 rounded-2xl bg-[#E2B4BD] text-sm font-black text-[#4A4A4A]' : 'min-h-12 rounded-2xl bg-emerald-400 text-sm font-black text-black'}>
                  {busy === 'completed' ? 'Saving...' : 'Completed'}
                </button>
                <button type="button" disabled={Boolean(busy)} onClick={() => void resolveCard('failed')} className={isGirlsTheme ? 'min-h-12 rounded-2xl border border-rose-300/60 bg-rose-50 text-sm font-black text-rose-600' : 'min-h-12 rounded-2xl bg-rose-500 text-sm font-black text-white'}>
                  {busy === 'failed' ? 'Saving...' : 'Failed'}
                </button>
              </>
            ) : (
              <button type="button" disabled={Boolean(busy)} onClick={() => void resolveCard('continue')} className={isGirlsTheme ? 'col-span-2 min-h-12 rounded-2xl bg-[#E2B4BD] text-sm font-black text-[#4A4A4A]' : 'col-span-2 min-h-12 rounded-2xl bg-accent text-sm font-black text-black'}>
                {busy === 'continue' ? 'Applying...' : 'Continue'}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function RepyGameLobbyScreen({
  currentUserId,
  gameId,
  initialGame,
  onBack,
  isGirlsTheme = false,
}: {
  currentUserId: number;
  gameId: number | null;
  initialGame?: RepyGameLobby | null;
  onBack: () => void;
  isGirlsTheme?: boolean;
}) {
  const [game, setGame] = useState<RepyGameLobby | null>(initialGame || null);
  const [loading, setLoading] = useState(!initialGame);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const resolvedGameId = Number(gameId || initialGame?.gameId || game?.gameId || 0);

  const loadGame = useMemo(() => async () => {
    if (!resolvedGameId) return;
    setLoading(true);
    setError('');
    try {
      const response: any = await api.getRepyGame(resolvedGameId);
      setGame(response?.game || null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to load RepyGames match.');
    } finally {
      setLoading(false);
    }
  }, [resolvedGameId]);

  useEffect(() => {
    if (!initialGame) void loadGame();
  }, [initialGame, loadGame]);

  useEffect(() => {
    const unsubscribe = socketService.onRepyGameLobbyUpdated((payload) => {
      if (Number(payload?.gameId || 0) !== resolvedGameId) return;
      setGame(payload as RepyGameLobby);
    });
    return unsubscribe;
  }, [resolvedGameId]);

  const isHost = Number(game?.hostUserId || 0) === currentUserId || game?.viewerRole === 'host';
  const isPlaying = game?.status === 'playing' || game?.status === 'active';
  const isFinished = ['completed', 'cancelled', 'expired', 'abandoned', 'invalid'].includes(String(game?.status || ''));
  const winner = game?.participants.find((participant) => participant.userId === Number(game?.gameplay?.currentPlayerUserId || 0));
  const canStart = isHost && Boolean(game?.allReady) && !isPlaying && !isFinished;

  const runAction = async (action: 'start' | 'cancel') => {
    if (!resolvedGameId) return;
    setBusy(action);
    setError('');
    try {
      const response: any = action === 'start'
        ? await api.startRepyGame(resolvedGameId)
        : await api.cancelRepyGame(resolvedGameId);
      setGame(response?.game || null);
    } catch (requestError) {
      const responseGame = (requestError as { data?: { game?: RepyGameLobby } })?.data?.game;
      if (responseGame) {
        setGame(responseGame);
        if (action === 'cancel' && ['completed', 'cancelled', 'expired', 'abandoned', 'invalid'].includes(String(responseGame.status || ''))) {
          return;
        }
      }
      if (action === 'cancel') {
        try {
          const response: any = await api.getRepyGame(resolvedGameId);
          if (response?.game) {
            setGame(response.game as RepyGameLobby);
            return;
          }
        } catch {
          // Keep the original error below.
        }
      }
      setError(requestError instanceof Error ? requestError.message : `Failed to ${action} game.`);
    } finally {
      setBusy('');
    }
  };

  const statusLabel = (participant: RepyGameParticipant) => {
    if (participant.role === 'host') return 'Host';
    if (participant.inviteStatus === 'accepted') return 'Ready';
    if (participant.inviteStatus === 'declined') return 'Declined';
    if (participant.inviteStatus === 'expired') return 'Expired';
    return 'Waiting...';
  };

  return (
    <div className={isGirlsTheme ? '-mx-4 min-h-[calc(100dvh-1rem)] bg-[#FFF5F5] px-4 pb-24 pt-4 text-[#4A4A4A] sm:-mx-6 sm:px-6' : 'min-h-screen pb-24 pt-4 text-text-primary'}>
      <div className="mb-6 flex items-center gap-4">
        <button type="button" onClick={onBack} className={isGirlsTheme ? 'flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2B4BD]/55 bg-white/72 text-[#A87884]' : 'surface-glass flex h-10 w-10 items-center justify-center rounded-xl text-text-primary'}>
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <div>
          <h1 className="text-xl font-semibold">Last Rep Standing</h1>
          <p className={isGirlsTheme ? 'mt-1 text-xs text-[#795E67]' : 'mt-1 text-xs text-text-secondary'}>
            {isPlaying ? 'Game in progress' : isHost ? 'Waiting for players' : "You're in"}
          </p>
        </div>
      </div>

      {loading ? (
        <div className={`flex items-center gap-2 text-sm ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}><LoaderCircle size={16} className="animate-spin" /> Loading game...</div>
      ) : error ? (
        <div className={isGirlsTheme ? 'rounded-2xl border border-rose-300/55 bg-rose-50/85 p-4 text-sm text-rose-600' : 'rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200'}>{error}</div>
      ) : game ? (
        <div className="space-y-5">
          <div className={isGirlsTheme ? 'rounded-3xl border border-[#E2B4BD]/50 bg-white/75 p-5' : 'rounded-3xl border border-white/10 bg-card p-5'}>
            <div className="flex items-center justify-between">
              <div>
                <div className={isGirlsTheme ? 'text-xs font-bold uppercase text-[#A87884]' : 'text-xs font-bold uppercase text-accent'}>
                  {isPlaying ? 'Host phone game' : game.allReady ? 'Everyone is ready' : 'Waiting room'}
                </div>
                <div className="mt-2 text-3xl font-electrolize font-bold">
                  {isPlaying ? (isHost ? 'Host controls' : 'Play on host phone') : `${game.acceptedCount} / ${game.totalPlayers} ready`}
                </div>
              </div>
              {game.allReady && !isPlaying ? <Check className={isGirlsTheme ? 'text-[#A87884]' : 'text-accent'} size={28} /> : null}
            </div>
            {!isHost && (
              <p className={isGirlsTheme ? 'mt-4 text-sm leading-6 text-[#795E67]' : 'mt-4 text-sm leading-6 text-text-secondary'}>
                All gameplay happens on {game.hostName}'s phone. Keep this screen for status only.
              </p>
            )}
          </div>

          <div className="space-y-3">
            {game.participants.map((participant) => (
              <div key={participant.userId} className={isGirlsTheme ? 'flex items-center gap-3 rounded-2xl border border-[#E2B4BD]/45 bg-white/70 p-3' : 'flex items-center gap-3 rounded-2xl border border-white/10 bg-card p-3'}>
                <RepyGameAvatar name={participant.name} src={participant.profilePicture} isGirlsTheme={isGirlsTheme} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{participant.name}</div>
                  <div className={isGirlsTheme ? 'text-xs text-[#795E67]' : 'text-xs text-text-secondary'}>{statusLabel(participant)}</div>
                </div>
                {participant.role === 'host' ? <Crown size={18} className={isGirlsTheme ? 'text-[#A87884]' : 'text-accent'} /> : participant.inviteStatus === 'accepted' ? <Check size={18} className={isGirlsTheme ? 'text-[#A87884]' : 'text-emerald-300'} /> : participant.inviteStatus === 'declined' ? <X size={18} className={isGirlsTheme ? 'text-rose-500' : 'text-rose-300'} /> : <LoaderCircle size={18} className={`animate-spin ${isGirlsTheme ? 'text-[#A87884]' : 'text-text-tertiary'}`} />}
              </div>
            ))}
          </div>

            {isFinished ? (
              <div className={isGirlsTheme ? 'rounded-3xl border border-[#E2B4BD]/50 bg-white/75 p-5' : 'rounded-3xl border border-white/10 bg-card p-5'}>
                <div className={isGirlsTheme ? 'text-xs font-bold uppercase text-[#A87884]' : 'text-xs font-bold uppercase text-accent'}>
                  Match finished
                </div>
                <div className="mt-2 text-3xl font-electrolize font-bold">
                  {game.status === 'completed' && winner ? `${winner.name} wins` : 'Game ended'}
                </div>
                <button
                  type="button"
                  onClick={onBack}
                  className={isGirlsTheme ? 'mt-5 min-h-12 w-full rounded-2xl bg-[#E2B4BD] text-sm font-bold text-[#4A4A4A]' : 'mt-5 min-h-12 w-full rounded-2xl bg-accent text-sm font-bold text-black'}
                >
                  Back to RepyGames
                </button>
              </div>
            ) : isPlaying ? (
            isHost ? (
              <RepyGameTable
                game={game}
                isHost={isHost}
                onGameUpdate={setGame}
                isGirlsTheme={isGirlsTheme}
              />
            ) : (
              <div className={isGirlsTheme ? 'rounded-3xl border border-[#E2B4BD]/50 bg-white/75 p-5' : 'rounded-3xl border border-white/10 bg-card p-5'}>
                <div className="text-sm font-semibold">Companion status</div>
                <p className={isGirlsTheme ? 'mt-2 text-sm leading-6 text-[#795E67]' : 'mt-2 text-sm leading-6 text-text-secondary'}>
                  Game is running on {game.hostName}'s phone. When it is your turn, use the host phone to draw your card.
                </p>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {canStart ? (
                <button
                  type="button"
                  disabled={busy === 'start'}
                  onClick={() => void runAction('start')}
                  className={isGirlsTheme ? 'min-h-12 rounded-2xl bg-[#E2B4BD] text-sm font-bold text-[#4A4A4A]' : 'min-h-12 rounded-2xl bg-accent text-sm font-bold text-black'}
                >
                  {busy === 'start' ? 'Starting...' : 'Start on host phone'}
                </button>
              ) : null}
              {isHost && !isFinished ? (
                <button
                  type="button"
                  disabled={busy === 'cancel'}
                  onClick={() => void runAction('cancel')}
                  className={isGirlsTheme ? 'min-h-12 rounded-2xl border border-rose-300/60 bg-rose-50 text-sm font-bold text-rose-600' : 'min-h-12 rounded-2xl border border-rose-500/20 bg-rose-500/10 text-sm font-bold text-rose-200'}
                >
                  {busy === 'cancel' ? 'Cancelling...' : 'Cancel game'}
                </button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

const getGenericWorkoutLabels = (language: AppLanguage) =>
  pickLanguage(language, {
    en: {
      workout: 'Workout',
      pushDay: 'Push Day',
      pullDay: 'Pull Day',
      legDay: 'Leg Day',
      restDay: 'Rest Day',
      day: 'Day',
    },
    ar: {
      workout: '\u062a\u0645\u0631\u064a\u0646',
      pushDay: '\u064a\u0648\u0645 \u0627\u0644\u062f\u0641\u0639',
      pullDay: '\u064a\u0648\u0645 \u0627\u0644\u0633\u062d\u0628',
      legDay: '\u064a\u0648\u0645 \u0627\u0644\u0623\u0631\u062c\u0644',
      restDay: '\u064a\u0648\u0645 \u0631\u0627\u062d\u0629',
      day: '\u0627\u0644\u064a\u0648\u0645',
    },
    it: {
      workout: 'Allenamento',
      pushDay: 'Giorno Push',
      pullDay: 'Giorno Pull',
      legDay: 'Giorno Gambe',
      restDay: 'Giorno di riposo',
      day: 'Giorno',
    },
    de: {
      workout: 'Workout',
      pushDay: 'Push-Tag',
      pullDay: 'Pull-Tag',
      legDay: 'Bein-Tag',
      restDay: 'Ruhetag',
      day: 'Tag',
    },
    fr: {
      workout: 'Entrainement',
      pushDay: 'Jour Push',
      pullDay: 'Jour Pull',
      legDay: 'Jour Jambes',
      restDay: 'Jour de repos',
      day: 'Jour',
    },
  });

const getDayFallbackLabel = (order: number, language: AppLanguage) =>
  `${getGenericWorkoutLabels(language).day} ${order}`;

const localizeGenericWorkoutName = (value: unknown, language: AppLanguage) => {
  const trimmed = String(value || '').trim();
  if (!trimmed) return getGenericWorkoutLabels(language).workout;

  const normalized = trimmed
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const labels = getGenericWorkoutLabels(language);

  if (normalized === 'workout') return labels.workout;
  if (normalized.includes('rest') || normalized.includes('recovery')) return labels.restDay;
  if (/\bpush\b/.test(normalized)) return labels.pushDay;
  if (/\bpull\b/.test(normalized)) return labels.pullDay;
  if (/\blegs?\b/.test(normalized)) return labels.legDay;
  return trimmed;
};

const resolveWeekPlanWorkoutName = (raw: unknown, exercises: any[], language: AppLanguage) => {
  const trimmed = String(raw || '').trim();
  if (trimmed) {
    const bookDisplayName = trimmed
      .replace(/^week\s+\d+\s*[-:]\s*/i, '')
      .replace(/^(?:t-?\s*[123](?:\s+(?:cutting|bulking))?|tank-?\s*1)\s*[-:]\s*/i, '')
      .trim();
    return localizeGenericWorkoutName(bookDisplayName || trimmed, language);
  }

  const muscles = exercises
    .flatMap((exercise: any) => parseTargetMuscles(exercise?.targetMuscles ?? exercise?.muscles ?? exercise?.muscleGroup))
    .map((entry) => String(entry || '').trim().toLowerCase());

  if (muscles.some((muscle) => ['chest', 'triceps', 'shoulders'].includes(muscle))) {
    return getGenericWorkoutLabels(language).pushDay;
  }
  if (muscles.some((muscle) => ['back', 'biceps', 'forearms'].includes(muscle))) {
    return getGenericWorkoutLabels(language).pullDay;
  }
  if (muscles.some((muscle) => ['quadriceps', 'hamstrings', 'glutes', 'calves'].includes(muscle))) {
    return getGenericWorkoutLabels(language).legDay;
  }
  return getGenericWorkoutLabels(language).workout;
};

const buildWeekPlanWorkoutChoices = (
  weeklyWorkouts: any[],
  language: AppLanguage,
): WeekPlanWorkoutChoice[] =>
  (Array.isArray(weeklyWorkouts) ? weeklyWorkouts : [])
    .map((workout: any, index: number) => {
      const exercises = normalizeTodayWorkoutExercises(workout?.exercises);
      const dayKey = normalizeWorkoutDayKey(workout?.day_name);
      const workoutName = resolveWeekPlanWorkoutName(workout?.workout_name, exercises, language);
      const estimatedDurationMinutes =
        Number(workout?.estimated_duration_minutes ?? workout?.estimatedDurationMinutes ?? 0) || null;

      return {
        key: String(workout?.id || `${dayKey || 'day'}-${index}`),
        workoutName,
        workoutType: String(workout?.workout_type || '').trim(),
        estimatedDurationMinutes,
        exercises,
        dayLabel: formatWorkoutDayLabel(
          dayKey,
          getDayFallbackLabel(Number(workout?.day_order || index + 1), language),
          language,
        ),
        dayOrder: Number(workout?.day_order || index + 1) || (index + 1),
      };
    })
    .sort((left, right) => left.dayOrder - right.dayOrder);

const findNextWeekPlanWorkoutChoice = (
  workouts: WeekPlanWorkoutChoice[],
  currentWorkoutKey?: string | null,
) => {
  if (!Array.isArray(workouts) || workouts.length === 0) return null;
  if (!currentWorkoutKey) return workouts[0] || null;

  const currentIndex = workouts.findIndex((workout) => workout.key === currentWorkoutKey);
  if (currentIndex < 0) return workouts[0] || null;
  return workouts[currentIndex + 1] || null;
};

const loadTodayExtraExercises = (keys: { workoutDate: string; extraExercises: string }) => {
  const today = new Date().toDateString();
  const savedDate = localStorage.getItem(keys.workoutDate);
  if (savedDate && savedDate !== today) return [];

  try {
    const raw = localStorage.getItem(keys.extraExercises);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const loadTodayExerciseCount = (keys: { workoutDate: string; exerciseCount: string }) => {
  const today = new Date().toDateString();
  const savedDate = localStorage.getItem(keys.workoutDate);
  if (savedDate && savedDate !== today) return 0;

  try {
    const raw = Number(localStorage.getItem(keys.exerciseCount) || 0);
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  } catch {
    return 0;
  }
};

const loadTodayExerciseSnapshotState = (keys: { workoutDate: string; exerciseSnapshot: string }) => {
  const today = new Date().toDateString();
  const savedDate = localStorage.getItem(keys.workoutDate);
  if (savedDate && savedDate !== today) {
    return {
      exercises: [] as any[],
      hasSnapshot: false,
    };
  }

  try {
    const raw = localStorage.getItem(keys.exerciseSnapshot);
    if (raw === null) {
      return {
        exercises: [] as any[],
        hasSnapshot: false,
      };
    }

    const parsed = JSON.parse(raw);
    return {
      exercises: Array.isArray(parsed) ? parsed : [],
      hasSnapshot: true,
    };
  } catch {
    return {
      exercises: [] as any[],
      hasSnapshot: false,
    };
  }
};

const hasCoachmarkTargets = (steps: CoachmarkStep[]) =>
  typeof document !== 'undefined'
  && steps.some((step) => Boolean(document.querySelector(`[data-coachmark-target="${step.targetId}"]`)));

type HomeView =
'main' |
'friends' |
'friendProfile' |
'friendChallenge' |
'repyGames' |
'repyGamePlayers' |
'repyGameLobby' |
'coachList' |
'chat' |
'calculator' |
'exercises' |
'books' |
'video' |
'recovery' |
'rank' |
'notifications' |
'notificationChallenge' |
'workoutDetail' |
'nutrition' |
'shop';

const HOME_VIEW_ORDER: HomeView[] = [
  'main',
  'workoutDetail',
  'nutrition',
  'shop',
  'friends',
  'friendProfile',
  'friendChallenge',
  'repyGames',
  'repyGamePlayers',
  'repyGameLobby',
  'coachList',
  'chat',
  'calculator',
  'exercises',
  'video',
  'books',
  'recovery',
  'rank',
  'notifications',
  'notificationChallenge',
];
export function Home({
  onNavigate,
  onTabBarVisibilityChange,
  requestedView = null,
  onRequestedViewConsumed,
  resetSignal = 0,
  guidedTourActive = false,
  onGuidedTourComplete,
  onGuidedTourDismiss,
}: HomeProps) {
  const [storedUserRefresh, setStoredUserRefresh] = useState(0);
  useEffect(() => {
    const refreshStoredUser = () => setStoredUserRefresh((current) => current + 1);
    window.addEventListener('repset:stored-user-changed', refreshStoredUser);
    window.addEventListener('repset:app-style-gender-changed', refreshStoredUser);
    window.addEventListener('storage', refreshStoredUser);
    return () => {
      window.removeEventListener('repset:stored-user-changed', refreshStoredUser);
      window.removeEventListener('repset:app-style-gender-changed', refreshStoredUser);
      window.removeEventListener('storage', refreshStoredUser);
    };
  }, []);

  const currentUser = useMemo(() => readStoredUser(), [storedUserRefresh]);
  const savedStyleGender = readHomeStyleGender();
  const isGirlsTheme = savedStyleGender
    ? isFemaleHomeUser(savedStyleGender)
    : isFemaleHomeUser(currentUser?.gender);
  const currentUserId = Number(currentUser?.id || 0);
  const workoutStorageScope = getUserStorageScope(currentUser);
  const workoutStorageKeys = getWorkoutStorageKeys(currentUser);
  const homeMetricKeys = getHomeMetricStorageKeys(currentUser);
  const todayKey = new Date().toDateString();

  const [view, setView] = useState<HomeView>('main');
  const [isComingSoonOpen, setIsComingSoonOpen] = useState(false);
  const [selectedRepyGame, setSelectedRepyGame] = useState<RepyGameLobby | null>(null);
  const [selectedRepyGameId, setSelectedRepyGameId] = useState<number | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<{
    name: string;
    muscle: string;
    video?: string | null;
    primaryMedia?: ExerciseRemoteMedia | null;
    media?: ExerciseRemoteMedia[];
    exerciseCatalogId?: number | null;
    targetMuscles?: string[];
    anatomy?: string | string[];
  } | null>(null);
  const [exerciseLibraryFilter, setExerciseLibraryFilter] = useState('All');
  const [selectedCoach, setSelectedCoach] = useState<{id: number, name: string} | null>(null);
  const [selectedFriend, setSelectedFriend] = useState<FriendMember | null>(null);
  const [acceptedChallengeContext, setAcceptedChallengeContext] = useState<{
    friendId: number;
    friendName: string;
    challengeKey: string;
    challengeSessionId: number;
  } | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [greeting, setGreeting] = useState('');
  const [overallRecovery, setOverallRecovery] = useState(
    () => readCachedPercent(homeMetricKeys.homeRecovery, 100),
  );
  const [todayWorkout, setTodayWorkout] = useState('Push Day');
  const [userProgram, setUserProgram] = useState<any>(null);
  const [todayWorkoutData, setTodayWorkoutData] = useState<any>(null);
  const [weekPlanWorkouts, setWeekPlanWorkouts] = useState<WeekPlanWorkoutChoice[]>([]);
  const [todayWorkoutSelection, setTodayWorkoutSelection] = useState<TodayWorkoutSelection | null>(
    () => readTodayWorkoutSelection(workoutStorageScope),
  );
  const [workoutProgress, setWorkoutProgress] = useState(() => {
    const savedDate = localStorage.getItem(workoutStorageKeys.workoutDate);
    if (savedDate && savedDate !== todayKey) return 0;
    return readCachedPercent(homeMetricKeys.homeWorkoutProgress, 0);
  });
  const [programProgress, setProgramProgress] = useState<any>(null);
  const [isHomeLoading, setIsHomeLoading] = useState(true);
  const [extraTodayExercises, setExtraTodayExercises] = useState<any[]>(
    () => loadTodayExtraExercises(workoutStorageKeys),
  );
  const [storedTodayExerciseCount, setStoredTodayExerciseCount] = useState(
    () => loadTodayExerciseCount(workoutStorageKeys),
  );
  const [storedTodayExerciseSnapshot, setStoredTodayExerciseSnapshot] = useState<any[]>(
    () => loadTodayExerciseSnapshotState(workoutStorageKeys).exercises,
  );
  const [hasStoredTodayExerciseSnapshot, setHasStoredTodayExerciseSnapshot] = useState<boolean>(
    () => loadTodayExerciseSnapshotState(workoutStorageKeys).hasSnapshot,
  );
  const [language, setLanguage] = useState<AppLanguage>(() => getActiveLanguage());
  const [coachmarkMode, setCoachmarkMode] = useState<'main' | null>(null);
  const [coachmarkStepIndex, setCoachmarkStepIndex] = useState(0);
  const hasTrackedHomeVisitRef = useRef(false);
  const previousViewRef = useRef<HomeView>('main');

  useScrollToTopOnChange([view, resetSignal]);

  useEffect(() => {
    onTabBarVisibilityChange?.(view !== 'friendChallenge');

    return () => {
      onTabBarVisibilityChange?.(true);
    };
  }, [onTabBarVisibilityChange, view]);

  useEffect(() => {
    const handleLanguageChanged = () => {
      setLanguage(getActiveLanguage());
    };

    handleLanguageChanged();
    window.addEventListener('app-language-changed', handleLanguageChanged);
    return () => window.removeEventListener('app-language-changed', handleLanguageChanged);
  }, []);

  useEffect(() => {
    previousViewRef.current = view;
  }, [view]);

  useEffect(() => {
    let cancelled = false;

    const refreshUnread = async () => {
      if (!currentUserId) {
        if (!cancelled) setUnreadCount(0);
        return;
      }
      try {
        const result = await api.getUnreadNotificationCount();
        if (cancelled) return;
        setUnreadCount(Number(result?.unreadCount || 0));
      } catch {
        if (!cancelled) setUnreadCount(0);
      }
    };

    void refreshUnread();
    const timer = window.setInterval(() => {
      void refreshUnread();
    }, 10000);
    window.addEventListener('repset:notification:new', refreshUnread);
    window.addEventListener('repset:notifications:changed', refreshUnread);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('repset:notification:new', refreshUnread);
      window.removeEventListener('repset:notifications:changed', refreshUnread);
    };
  }, [currentUserId, view]);

  const selectedTodayWorkout = useMemo(
    () => weekPlanWorkouts.find((workout) => workout.key === todayWorkoutSelection?.workoutKey) || null,
    [todayWorkoutSelection?.workoutKey, weekPlanWorkouts],
  );
  const nextRecommendedWorkout = useMemo(
    () => findNextWeekPlanWorkoutChoice(weekPlanWorkouts, todayWorkoutSelection?.workoutKey),
    [todayWorkoutSelection?.workoutKey, weekPlanWorkouts],
  );
  const shouldChooseWorkoutToday = !!(weekPlanWorkouts.length && !todayWorkoutSelection?.workoutKey);
  const shouldSuggestRecoveryFirst = !!(
    todayWorkoutSelection?.completed
    && Number(overallRecovery || 0) < 60
  );
  const restDayLabel = getGenericWorkoutLabels(language).restDay;
  const customWorkoutLabel = pickLanguage(language, {
    en: 'Custom Workout',
    ar: '\u062a\u0645\u0631\u064a\u0646 \u0645\u062e\u0635\u0635',
    it: 'Allenamento personalizzato',
    de: 'Benutzerdefiniertes Workout',
  });
  const workoutCardCopy = useMemo(
    () => pickLanguage(language, {
      en: {
        recoveryFirst: 'Recovery first',
        recoveryMessage: (recovery: number) => `Recovery is ${recovery}%. A rest or lighter day is the better next move.`,
        recommendedNext: 'Recommended next',
        chooseTraining: 'Choose today\'s training',
        chooseWorkoutBody: 'Pick the session from your week plan that fits today.',
        tapToOpenPlan: 'Tap to open your week plan',
        chooseFromPlan: 'Choose from My Plan',
        viewMyPlan: 'View My Plan',
        ready: 'Ready',
        done: 'Done',
        fullyDone: 'Fully Done',
      },
      ar: {
        recoveryFirst: '\u0627\u0644\u062a\u0639\u0627\u0641\u064a \u0623\u0648\u0644\u0627',
        recoveryMessage: (recovery: number) => `\u0627\u0644\u062a\u0639\u0627\u0641\u064a \u0644\u062f\u064a\u0643 \u0627\u0644\u0622\u0646 ${recovery}%. \u062e\u0630 \u0631\u0627\u062d\u0629 \u0623\u0648 \u062d\u0635\u0629 \u0623\u062e\u0641 \u0642\u0628\u0644 \u0627\u0644\u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u062a\u0627\u0644\u064a.`,
        recommendedNext: '\u0627\u0644\u0627\u0642\u062a\u0631\u0627\u062d \u0627\u0644\u062a\u0627\u0644\u064a',
        chooseTraining: '\u0627\u062e\u062a\u0631 \u062a\u062f\u0631\u064a\u0628 \u0627\u0644\u064a\u0648\u0645',
        chooseWorkoutBody: '\u0627\u062e\u062a\u0631 \u0645\u0646 \u062e\u0637\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639 \u0627\u0644\u062d\u0635\u0629 \u0627\u0644\u062a\u064a \u062a\u0646\u0627\u0633\u0628\u0643 \u0627\u0644\u064a\u0648\u0645.',
        tapToOpenPlan: '\u0627\u0636\u063a\u0637 \u0644\u0641\u062a\u062d \u062e\u0637\u062a\u0643 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064a\u0629',
        chooseFromPlan: '\u0627\u062e\u062a\u0631 \u0645\u0646 \u062e\u0637\u062a\u064a',
        viewMyPlan: '\u0627\u0637\u0644\u0639 \u0639\u0644\u0649 \u062e\u0637\u062a\u064a',
        ready: '\u062c\u0627\u0647\u0632',
        done: '\u062a\u0645',
        fullyDone: '\u0645\u0643\u062a\u0645\u0644 \u0643\u0644\u064a\u0627',
      },
      it: {
        recoveryFirst: 'Prima il recupero',
        recoveryMessage: (recovery: number) => `Il tuo recupero ora e ${recovery}%. Meglio scegliere riposo o una sessione piu leggera prima del prossimo allenamento.`,
        recommendedNext: 'Prossimo consiglio',
        chooseTraining: 'Scegli l\'allenamento di oggi',
        chooseWorkoutBody: 'Scegli dalla tua settimana la sessione piu adatta a oggi.',
        tapToOpenPlan: 'Tocca per aprire il tuo piano settimanale',
        chooseFromPlan: 'Scegli dal mio piano',
        viewMyPlan: 'Apri il mio piano',
        ready: 'Pronto',
        done: 'Fatto',
        fullyDone: 'Completato',
      },
      de: {
        recoveryFirst: 'Erholung zuerst',
        recoveryMessage: (recovery: number) => `Deine Erholung liegt bei ${recovery}%. Ein Ruhetag oder eine leichtere Einheit ist jetzt die bessere Wahl.`,
        recommendedNext: 'Empfohlener nachster Schritt',
        chooseTraining: 'Wahle dein heutiges Training',
        chooseWorkoutBody: 'Wahle aus deinem Wochenplan die Einheit, die heute passt.',
        tapToOpenPlan: 'Tippe hier, um deinen Wochenplan zu offnen',
        chooseFromPlan: 'Aus meinem Plan wahlen',
        viewMyPlan: 'Meinen Plan offnen',
        ready: 'Bereit',
        done: 'Fertig',
        fullyDone: 'Ganz erledigt',
      },
      fr: {
        recoveryFirst: 'Recuperation d abord',
        recoveryMessage: (recovery: number) => `Ta recuperation est a ${recovery}%. Un jour de repos ou une seance plus legere est le meilleur choix maintenant.`,
        recommendedNext: 'Prochaine recommandation',
        chooseTraining: 'Choisis l entrainement du jour',
        chooseWorkoutBody: 'Choisis dans ton programme hebdomadaire la seance qui convient a aujourd hui.',
        tapToOpenPlan: 'Appuie pour ouvrir ton programme de la semaine',
        chooseFromPlan: 'Choisir depuis Mon Plan',
        viewMyPlan: 'Voir Mon Plan',
        ready: 'Pret',
        done: 'Termine',
        fullyDone: 'Complet',
      },
    }),
    [language],
  );
  const workoutRecommendation = useMemo(() => {
    if (!todayWorkoutSelection?.completed) return null;
    if (shouldSuggestRecoveryFirst) {
      return {
        title: workoutCardCopy.recoveryFirst,
        detail: workoutCardCopy.recoveryMessage(Math.round(overallRecovery)),
      };
    }
    if (!nextRecommendedWorkout) return null;
    return {
      title: workoutCardCopy.recommendedNext,
      detail: `${nextRecommendedWorkout.workoutName} - ${nextRecommendedWorkout.dayLabel}`,
    };
  }, [nextRecommendedWorkout, overallRecovery, shouldSuggestRecoveryFirst, todayWorkoutSelection?.completed, workoutCardCopy]);
  const todayWorkoutExercises = useMemo(() => {
    const baseExercises = normalizeTodayWorkoutExercises(todayWorkoutData?.exercises);
    const extraExercises = normalizeTodayWorkoutExercises(extraTodayExercises);
    const snapshotExercises = normalizeTodayWorkoutExercises(storedTodayExerciseSnapshot);
    const seen = new Set<string>();
    const mergedExercises = [...baseExercises, ...extraExercises];
    const preferredExercises = hasStoredTodayExerciseSnapshot
      ? snapshotExercises
      : mergedExercises;

    return preferredExercises.filter((exercise: any) => {
      const key = getExerciseName(exercise).toLowerCase();
      if (!key) return false;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [todayWorkoutData, extraTodayExercises, hasStoredTodayExerciseSnapshot, storedTodayExerciseSnapshot]);
  const todayWorkoutExerciseCount = Math.max(todayWorkoutExercises.length, storedTodayExerciseCount);
  const hasAnyTodayExercises = todayWorkoutExerciseCount > 0;
  const isWorkoutCardRestDay = !shouldChooseWorkoutToday && todayWorkout === 'Rest Day' && !hasAnyTodayExercises;
  const workoutCardTitle = shouldChooseWorkoutToday
    ? workoutCardCopy.chooseTraining
    : (todayWorkout === 'Rest Day' && hasAnyTodayExercises
      ? customWorkoutLabel
      : localizeGenericWorkoutName(todayWorkout, language));
  const workoutCardSubtitle = shouldChooseWorkoutToday
    ? null
    : (workoutRecommendation?.detail ?? null);
  const workoutCardDetailLines = shouldChooseWorkoutToday
    ? [workoutCardCopy.tapToOpenPlan]
    : undefined;
  const workoutCardActionLabel = shouldChooseWorkoutToday
    ? workoutCardCopy.chooseFromPlan
    : todayWorkoutSelection?.completed
      ? workoutCardCopy.viewMyPlan
      : undefined;
  const workoutCardProgressCaption = shouldChooseWorkoutToday
    ? workoutCardCopy.ready
    : todayWorkoutSelection?.completed
      ? workoutCardCopy.done
      : undefined;
  const workoutCardTitleDisplay = shouldChooseWorkoutToday ? workoutCardCopy.chooseTraining : workoutCardTitle;
  const workoutCardSubtitleDisplay = workoutCardSubtitle;
  const workoutCardDetailLinesDisplay = shouldChooseWorkoutToday ? [workoutCardCopy.tapToOpenPlan] : workoutCardDetailLines;
  const workoutCardActionLabelDisplay = shouldChooseWorkoutToday
    ? workoutCardCopy.chooseFromPlan
    : todayWorkoutSelection?.completed
      ? workoutCardCopy.viewMyPlan
      : workoutCardActionLabel;
  const workoutCardProgressCaptionDisplay = shouldChooseWorkoutToday
    ? workoutCardCopy.ready
    : todayWorkoutSelection?.completed
      ? workoutCardCopy.done
      : workoutCardProgressCaption;
  const workoutCardProgressDisplayLabel = shouldChooseWorkoutToday
    ? null
    : todayWorkoutSelection?.completed
      ? workoutCardCopy.fullyDone
      : null;

  const handleOpenWorkoutCard = () => {
    if (todayWorkoutSelection?.workoutKey) {
      onNavigate('workout', OPEN_PICKED_WORKOUT_PLAN);
      return;
    }

    onNavigate('workout', workoutCardTitleDisplay);
  };

  const rankName = String(programProgress?.rank || 'Bronze');
  const rankBadgeImage = getRankBadgeImage(rankName);
  const coachmarkScope = getCoachmarkUserScope(currentUser);
  const coachmarkDefaultSeenSteps = useMemo(
    () => ({
      header: false,
      today_gradient: false,
      today_plan: false,
      rank: false,
      notifications: false,
      today_action: false,
      today_progress: false,
      friends: false,
      recovery: false,
      repy_ai: false,
      shop: false,
      nutrition: false,
      exercises: false,
      books: false,
      my_plan_tab: false,
    }),
    [],
  );
  const coachmarkStorageOptions = useMemo(
    () => ({
      tourId: HOME_COACHMARK_TOUR_ID,
      version: HOME_COACHMARK_VERSION,
      userScope: coachmarkScope,
      defaultSeenSteps: coachmarkDefaultSeenSteps,
    }),
    [coachmarkDefaultSeenSteps, coachmarkScope],
  );
  const homeCopy = useMemo(
    () => pickLanguage(language, {
      en: {
        goodMorning: 'Good morning',
        readyNextSession: 'Ready for your next session?',
        quickActions: 'Quick actions',
        repyAi: 'RepyGames',
        library: 'Library',
        nutrition: 'Nutrition',
        tagline: 'Ready to crush your goals today?',
        rank: 'Rank',
        pointsShort: 'pts',
        myNutrition: 'My Nutrition',
        shop: 'Shop',
        comingSoon: 'Coming soon',
        ok: 'OK',
        books: 'Books',
        back: 'Back',
        eatWellAndRecover: 'Eat well and recover',
        sets: 'sets',
        reps: 'reps',
        rest: 'rest',
        challenge: 'Challenge',
        challengePlaceholder: (name: string) => `Challenge screen placeholder for ${name}.`,
        defaultFriendName: 'this friend',
        heroDefaultTitle: 'Keep your streak moving',
        heroDefaultBody: 'One smart action today keeps your momentum alive.',
        heroStatPoints: 'pts to next rank',
        rivalryPrefix: 'Rivalry',
        actionLabel: 'Behavior engine',
      },
      ar: {
        goodMorning: '\u0635\u0628\u0627\u062d \u0627\u0644\u062e\u064a\u0631',
        readyNextSession: '\u062c\u0627\u0647\u0632 \u0644\u062c\u0644\u0633\u062a\u0643 \u0627\u0644\u0642\u0627\u062f\u0645\u0629\u061f',
        quickActions: '\u0625\u062c\u0631\u0627\u0621\u0627\u062a \u0633\u0631\u064a\u0639\u0629',
        repyAi: 'RepyGames',
        library: '\u0627\u0644\u0645\u0643\u062a\u0628\u0629',
        nutrition: '\u0627\u0644\u062a\u063a\u0630\u064a\u0629',
        tagline: '\u062c\u0627\u0647\u0632 \u0644\u062a\u062d\u0642\u064a\u0642 \u0623\u0647\u062f\u0627\u0641\u0643 \u0627\u0644\u064a\u0648\u0645\u061f',
        rank: '\u0627\u0644\u0631\u062a\u0628\u0629',
        pointsShort: '\u0646\u0642\u0637\u0629',
        myNutrition: '\u062a\u063a\u0630\u064a\u062a\u064a',
        shop: '\u0627\u0644\u0645\u062a\u062c\u0631',
        comingSoon: '\u0642\u0631\u064a\u0628\u0627',
        ok: '\u062d\u0633\u0646\u0627',
        books: '\u0627\u0644\u0643\u062a\u0628',
        back: '\u0631\u062c\u0648\u0639',
        eatWellAndRecover: '\u0643\u0644 \u062c\u064a\u062f\u0627 \u0648\u062a\u0639\u0627\u0641',
        sets: '\u0645\u062c\u0645\u0648\u0639\u0627\u062a',
        reps: '\u062a\u0643\u0631\u0627\u0631\u0627\u062a',
        rest: '\u0631\u0627\u062d\u0629',
        challenge: '\u0627\u0644\u062a\u062d\u062f\u064a',
        challengePlaceholder: (name: string) => `\u0647\u0630\u0647 \u0634\u0627\u0634\u0629 \u062a\u062c\u0631\u064a\u0628\u064a\u0629 \u0644\u0644\u062a\u062d\u062f\u064a \u0645\u0639 ${name}.`,
        defaultFriendName: '\u0647\u0630\u0627 \u0627\u0644\u0635\u062f\u064a\u0642',
        heroDefaultTitle: '\u062d\u0627\u0641\u0638 \u0639\u0644\u0649 \u0632\u062e\u0645\u0643',
        heroDefaultBody: '\u062e\u0637\u0648\u0629 \u0630\u0643\u064a\u0629 \u0627\u0644\u064a\u0648\u0645 \u062a\u062d\u0627\u0641\u0638 \u0639\u0644\u0649 \u062a\u0642\u062f\u0645\u0643.',
        heroStatPoints: '\u0646\u0642\u0637\u0629 \u0644\u0644\u0631\u062a\u0628\u0629 \u0627\u0644\u062a\u0627\u0644\u064a\u0629',
        rivalryPrefix: '\u0627\u0644\u0645\u0646\u0627\u0641\u0633\u0629',
        actionLabel: '\u0645\u062d\u0631\u0643 \u0627\u0644\u0633\u0644\u0648\u0643',
      },
      it: {
        goodMorning: 'Buongiorno',
        readyNextSession: 'Pronto per la prossima sessione?',
        quickActions: 'Azioni rapide',
        repyAi: 'RepyGames',
        library: 'Libreria',
        nutrition: 'Nutrizione',
        tagline: 'Pronto a raggiungere i tuoi obiettivi oggi?',
        rank: 'Grado',
        pointsShort: 'pt',
        myNutrition: 'La mia nutrizione',
        shop: 'Negozio',
        comingSoon: 'In arrivo',
        ok: 'OK',
        books: 'Libri',
        back: 'Indietro',
        eatWellAndRecover: 'Mangia bene e recupera',
        sets: 'serie',
        reps: 'ripetizioni',
        rest: 'recupero',
        challenge: 'Sfida',
        challengePlaceholder: (name: string) => `Schermata segnaposto della sfida per ${name}.`,
        defaultFriendName: 'questo amico',
        heroDefaultTitle: 'Proteggi il tuo slancio',
        heroDefaultBody: 'Una buona azione oggi mantiene viva la tua progressione.',
        heroStatPoints: 'pt al prossimo grado',
        rivalryPrefix: 'Rivalita',
        actionLabel: 'Motore di progresso',
      },
      de: {
        goodMorning: 'Guten Morgen',
        readyNextSession: 'Bereit fur deine nachste Einheit?',
        quickActions: 'Schnellaktionen',
        repyAi: 'RepyGames',
        library: 'Bibliothek',
        nutrition: 'Ernahrung',
        tagline: 'Bereit, heute deine Ziele zu erreichen?',
        rank: 'Rang',
        pointsShort: 'Pkt',
        myNutrition: 'Meine Ernahrung',
        shop: 'Shop',
        comingSoon: 'Demnachst',
        ok: 'OK',
        books: 'Bucher',
        back: 'Zuruck',
        eatWellAndRecover: 'Iss gut und erhole dich',
        sets: 'Satze',
        reps: 'Wiederholungen',
        rest: 'Pause',
        challenge: 'Challenge',
        challengePlaceholder: (name: string) => `Challenge-Platzhalter fur ${name}.`,
        defaultFriendName: 'dieser Freund',
        heroDefaultTitle: 'Halte deinen Lauf am Leben',
        heroDefaultBody: 'Eine kluge Aktion heute haelt deinen Fortschritt in Bewegung.',
        heroStatPoints: 'Pkt bis zum naechsten Rang',
        rivalryPrefix: 'Rivale',
        actionLabel: 'Momentum',
      },
      fr: {
        goodMorning: 'Bonjour',
        readyNextSession: 'Pret pour ta prochaine seance ?',
        quickActions: 'Actions rapides',
        repyAi: 'RepyGames',
        library: 'Bibliotheque',
        nutrition: 'Nutrition',
        tagline: 'Pret a atteindre tes objectifs aujourd hui ?',
        rank: 'Rang',
        pointsShort: 'pts',
        myNutrition: 'Ma Nutrition',
        shop: 'Boutique',
        comingSoon: 'Bientot disponible',
        ok: 'OK',
        books: 'Livres',
        back: 'Retour',
        eatWellAndRecover: 'Mange bien et recupere',
        sets: 'series',
        reps: 'repetitions',
        rest: 'repos',
        challenge: 'Defi',
        challengePlaceholder: (name: string) => `Ecran de demonstration du defi pour ${name}.`,
        defaultFriendName: 'cet ami',
        heroDefaultTitle: 'Garde ton elan',
        heroDefaultBody: 'Une bonne action aujourd hui entretient ta progression.',
        heroStatPoints: 'pts vers le prochain rang',
        rivalryPrefix: 'Rivalite',
        actionLabel: 'Moteur de progression',
      },
    }),
    [language],
  );
  const coachmarkCopy = useMemo(
    () => pickLanguage(language, {
      en: {
        next: 'Next',
        skip: 'Skip',
        finish: 'Got it',
        startHereTitle: shouldChooseWorkoutToday ? 'Choose from My Plan' : 'Open your workout',
        startHereBody: shouldChooseWorkoutToday
          ? 'If you have not picked a session yet, tap here to go to My Plan and choose today\'s workout.'
          : 'Once today\'s session is saved, tap here to open the full workout plan and start training.',
        startHereAction: shouldChooseWorkoutToday ? 'Open My Plan' : 'Open Workout',
        todayActionTitle: shouldChooseWorkoutToday ? 'Choose from My Plan' : 'Start from here',
        todayActionBody: shouldChooseWorkoutToday
          ? 'This button takes you straight to My Plan so you can select the workout for today.'
          : 'This button opens the workout you saved for today so you can begin quickly.',
        todayProgressTitle: 'Today progress',
        todayProgressBody: 'This circle shows how much of today\'s workout is complete.',
        recoveryTitle: 'Train smarter',
        recoveryBody: 'Recovery shows how ready your body is before your next session.',
        progressTitle: 'See your growth',
        progressBody: 'Track your consistency, performance and strength improvements here.',
        rankTitle: 'Track your rank',
        rankBody: 'Your badge and RP show your current level. Tap it to see your rank progress and rewards.',
        notificationsTitle: 'Check notifications',
        notificationsBody: 'This bell keeps important updates close, including friend activity, challenges, and reminders.',
        friendsTitle: 'Train with your people',
        friendsBody: 'Open Friends to connect with gym members, compare progress, and start challenges.',
        repyAiTitle: 'Ask RepyGames',
        repyAiBody: 'Use RepyGames for quick coaching help and smart guidance when this assistant is available.',
        shopTitle: 'Open the shop',
        shopBody: 'The Shop area is where app gear, offers, and future upgrades will live.',
        nutritionTitle: 'Fuel your results',
        nutritionBody: 'Get guidance for calories and protein based on your goal.',
        exercisesTitle: 'Learn each movement',
        exercisesBody: 'Use this card to browse exercises and watch how each movement should be performed.',
        booksTitle: 'Build your knowledge',
        booksBody: 'This card is for educational guides and books that help you understand your training better.',
        myPlanTabTitle: 'Go to My Plan',
        myPlanTabBody: 'Home is finished. Tap My Plan in the appbar to continue the tour on your training plan.',
        myPlanTabAction: 'Open My Plan',
      },
      ar: {
        next: '\u0627\u0644\u062a\u0627\u0644\u064a',
        skip: '\u062a\u062e\u0637\u064a',
        finish: '\u062d\u0633\u0646\u0627',
        startHereTitle: shouldChooseWorkoutToday ? '\u0627\u062e\u062a\u0631 \u0645\u0646 \u062e\u0637\u062a\u0643' : '\u0627\u0641\u062a\u062d \u062a\u0645\u0631\u064a\u0646\u0643',
        startHereBody: shouldChooseWorkoutToday
          ? '\u0625\u0630\u0627 \u0644\u0645 \u062a\u062e\u062a\u0631 \u062d\u0635\u0629 \u0628\u0639\u062f\u060c \u0627\u0636\u063a\u0637 \u0647\u0646\u0627 \u0644\u0644\u0630\u0647\u0627\u0628 \u0625\u0644\u0649 \u062e\u0637\u062a\u0643 \u0648\u0627\u062e\u062a\u064a\u0627\u0631 \u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u064a\u0648\u0645.'
          : '\u0628\u0639\u062f \u062d\u0641\u0638 \u062d\u0635\u0629 \u0627\u0644\u064a\u0648\u0645\u060c \u0627\u0636\u063a\u0637 \u0647\u0646\u0627 \u0644\u0641\u062a\u062d \u062e\u0637\u0629 \u0627\u0644\u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u0643\u0627\u0645\u0644\u0629 \u0648\u0627\u0644\u0628\u062f\u0621.',
        startHereAction: shouldChooseWorkoutToday ? '\u0627\u0641\u062a\u062d \u062e\u0637\u062a\u064a' : '\u0627\u0641\u062a\u062d \u0627\u0644\u062a\u0645\u0631\u064a\u0646',
        todayActionTitle: shouldChooseWorkoutToday ? '\u0627\u062e\u062a\u0631 \u0645\u0646 \u062e\u0637\u062a\u064a' : '\u0627\u0628\u062f\u0623 \u0645\u0646 \u0647\u0646\u0627',
        todayActionBody: shouldChooseWorkoutToday
          ? '\u064a\u0623\u062e\u0630\u0643 \u0647\u0630\u0627 \u0627\u0644\u0632\u0631 \u0645\u0628\u0627\u0634\u0631\u0629 \u0625\u0644\u0649 \u062e\u0637\u062a\u064a \u0644\u0627\u062e\u062a\u064a\u0627\u0631 \u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u064a\u0648\u0645.'
          : '\u064a\u0641\u062a\u062d \u0647\u0630\u0627 \u0627\u0644\u0632\u0631 \u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u064a\u0648\u0645 \u0627\u0644\u0645\u062d\u0641\u0648\u0638 \u0644\u062a\u0628\u062f\u0623 \u0628\u0633\u0631\u0639\u0629.',
        todayProgressTitle: '\u062a\u0642\u062f\u0645 \u0627\u0644\u064a\u0648\u0645',
        todayProgressBody: '\u062a\u0639\u0631\u0636 \u0647\u0630\u0647 \u0627\u0644\u062f\u0627\u0626\u0631\u0629 \u0646\u0633\u0628\u0629 \u0625\u0643\u0645\u0627\u0644 \u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u064a\u0648\u0645.',
        recoveryTitle: '\u062a\u062f\u0631\u0628 \u0628\u0630\u0643\u0627\u0621',
        recoveryBody: '\u064a\u0639\u0631\u0636 \u0627\u0644\u062a\u0639\u0627\u0641\u064a \u0645\u062f\u0649 \u062c\u0627\u0647\u0632\u064a\u0629 \u062c\u0633\u0645\u0643 \u0642\u0628\u0644 \u0627\u0644\u062c\u0644\u0633\u0629 \u0627\u0644\u062a\u0627\u0644\u064a\u0629.',
        progressTitle: '\u0634\u0627\u0647\u062f \u062a\u0637\u0648\u0631\u0643',
        progressBody: '\u062a\u062a\u0628\u0639 \u0627\u0646\u062a\u0638\u0627\u0645\u0643 \u0648\u0623\u062f\u0627\u0621\u0643 \u0648\u062a\u062d\u0633\u0646 \u0642\u0648\u062a\u0643 \u0645\u0646 \u0647\u0646\u0627.',
        rankTitle: '\u062a\u0627\u0628\u0639 \u0631\u062a\u0628\u062a\u0643',
        rankBody: '\u062a\u0639\u0631\u0636 \u0627\u0644\u0634\u0627\u0631\u0629 \u0648\u0646\u0642\u0627\u0637 RP \u0645\u0633\u062a\u0648\u0627\u0643 \u0627\u0644\u062d\u0627\u0644\u064a. \u0627\u0636\u063a\u0637 \u0639\u0644\u064a\u0647\u0627 \u0644\u0631\u0624\u064a\u0629 \u062a\u0642\u062f\u0645 \u0627\u0644\u0631\u062a\u0628\u0629 \u0648\u0627\u0644\u0645\u0643\u0627\u0641\u0622\u062a.',
        notificationsTitle: '\u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a',
        notificationsBody: '\u064a\u062d\u062a\u0641\u0638 \u0632\u0631 \u0627\u0644\u062c\u0631\u0633 \u0628\u0627\u0644\u062a\u062d\u062f\u064a\u062b\u0627\u062a \u0627\u0644\u0645\u0647\u0645\u0629 \u0645\u062b\u0644 \u0646\u0634\u0627\u0637 \u0627\u0644\u0623\u0635\u062f\u0642\u0627\u0621 \u0648\u0627\u0644\u062a\u062d\u062f\u064a\u0627\u062a \u0648\u0627\u0644\u062a\u0630\u0643\u064a\u0631\u0627\u062a.',
        friendsTitle: '\u062a\u062f\u0631\u0628 \u0645\u0639 \u0623\u0635\u062f\u0642\u0627\u0626\u0643',
        friendsBody: '\u0627\u0641\u062a\u062d \u0627\u0644\u0623\u0635\u062f\u0642\u0627\u0621 \u0644\u0644\u062a\u0648\u0627\u0635\u0644 \u0645\u0639 \u0623\u0639\u0636\u0627\u0621 \u0627\u0644\u062c\u064a\u0645 \u0648\u0645\u0642\u0627\u0631\u0646\u0629 \u0627\u0644\u062a\u0642\u062f\u0645 \u0648\u0628\u062f\u0621 \u0627\u0644\u062a\u062d\u062f\u064a\u0627\u062a.',
        repyAiTitle: '\u0627\u0633\u0623\u0644 RepyGames',
        repyAiBody: '\u0627\u0633\u062a\u062e\u062f\u0645 RepyGames \u0644\u0644\u0645\u0633\u0627\u0639\u062f\u0629 \u0627\u0644\u062a\u062f\u0631\u064a\u0628\u064a\u0629 \u0627\u0644\u0633\u0631\u064a\u0639\u0629 \u0648\u0627\u0644\u0625\u0631\u0634\u0627\u062f \u0627\u0644\u0630\u0643\u064a \u0639\u0646\u062f \u062a\u0648\u0641\u0631\u0647.',
        shopTitle: '\u0627\u0641\u062a\u062d \u0627\u0644\u0645\u062a\u062c\u0631',
        shopBody: '\u0645\u0646\u0637\u0642\u0629 \u0627\u0644\u0645\u062a\u062c\u0631 \u0645\u062e\u0635\u0635\u0629 \u0644\u0645\u0639\u062f\u0627\u062a \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0648\u0627\u0644\u0639\u0631\u0648\u0636 \u0648\u0627\u0644\u062a\u0631\u0642\u064a\u0627\u062a \u0627\u0644\u0642\u0627\u062f\u0645\u0629.',
        nutritionTitle: '\u063a\u0630 \u0646\u062a\u0627\u0626\u062c\u0643',
        nutritionBody: '\u0627\u062d\u0635\u0644 \u0639\u0644\u0649 \u0625\u0631\u0634\u0627\u062f\u0627\u062a \u0644\u0644\u0633\u0639\u0631\u0627\u062a \u0648\u0627\u0644\u0628\u0631\u0648\u062a\u064a\u0646 \u0628\u0645\u0627 \u064a\u0646\u0627\u0633\u0628 \u0647\u062f\u0641\u0643.',
        exercisesTitle: '\u062a\u0639\u0644\u0645 \u0627\u0644\u062d\u0631\u0643\u0627\u062a',
        exercisesBody: '\u0627\u0633\u062a\u062e\u062f\u0645 \u0647\u0630\u0647 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0644\u0627\u0633\u062a\u0643\u0634\u0627\u0641 \u0627\u0644\u062a\u0645\u0627\u0631\u064a\u0646 \u0627\u0644\u0635\u062d\u064a\u062d\u0629 \u0648\u0645\u0634\u0627\u0647\u062f\u0629 \u0627\u0644\u0634\u0631\u062d \u0642\u0628\u0644 \u0623\u0646 \u062a\u0628\u062f\u0623.',
        booksTitle: '\u0645\u0643\u062a\u0628\u0629 \u0645\u0639\u0631\u0641\u064a\u0629',
        booksBody: '\u0647\u0630\u0647 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0645\u062e\u0635\u0635\u0629 \u0644\u0644\u0645\u062d\u062a\u0648\u0649 \u0627\u0644\u062a\u0639\u0644\u064a\u0645\u064a \u0648\u0627\u0644\u0643\u062a\u0628 \u0627\u0644\u062a\u064a \u062a\u0633\u0627\u0639\u062f\u0643 \u0639\u0644\u0649 \u0641\u0647\u0645 \u0627\u0644\u062a\u062f\u0631\u064a\u0628 \u0628\u0634\u0643\u0644 \u0623\u0641\u0636\u0644.',
        myPlanTabTitle: '\u0627\u0646\u062a\u0642\u0644 \u0625\u0644\u0649 \u062e\u0637\u062a\u064a',
        myPlanTabBody: '\u0627\u0646\u062a\u0647\u062a \u062c\u0648\u0644\u0629 \u0627\u0644\u0647\u0648\u0645. \u0627\u0636\u063a\u0637 \u062e\u0637\u062a\u064a \u0641\u064a \u0634\u0631\u064a\u0637 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0644\u0645\u062a\u0627\u0628\u0639\u0629 \u0627\u0644\u062c\u0648\u0644\u0629 \u0639\u0644\u0649 \u062e\u0637\u0629 \u0627\u0644\u062a\u062f\u0631\u064a\u0628.',
        myPlanTabAction: '\u0627\u0641\u062a\u062d \u062e\u0637\u062a\u064a',
      },
      it: {
        next: 'Avanti',
        skip: 'Salta',
        finish: 'Ho capito',
        startHereTitle: shouldChooseWorkoutToday ? 'Scegli dal mio piano' : 'Apri il tuo allenamento',
        startHereBody: shouldChooseWorkoutToday
          ? 'Se non hai ancora scelto una sessione, tocca qui per aprire il tuo piano e selezionare l\'allenamento di oggi.'
          : 'Quando la sessione di oggi e salvata, tocca qui per aprire il piano completo e iniziare ad allenarti.',
        startHereAction: shouldChooseWorkoutToday ? 'Apri il mio piano' : 'Apri allenamento',
        todayActionTitle: shouldChooseWorkoutToday ? 'Scegli dal mio piano' : 'Inizia da qui',
        todayActionBody: shouldChooseWorkoutToday
          ? 'Questo pulsante ti porta subito al tuo piano per scegliere l allenamento di oggi.'
          : 'Questo pulsante apre l allenamento salvato per oggi, cosi puoi iniziare rapidamente.',
        todayProgressTitle: 'Progressi di oggi',
        todayProgressBody: 'Questo cerchio mostra quanto dell allenamento di oggi e stato completato.',
        recoveryTitle: 'Allenati con intelligenza',
        recoveryBody: 'Il recupero mostra quanto il tuo corpo e pronto prima della prossima sessione.',
        progressTitle: 'Guarda la tua crescita',
        progressBody: 'Monitora costanza, prestazioni e miglioramenti della forza da qui.',
        rankTitle: 'Segui il tuo grado',
        rankBody: 'Badge e RP mostrano il tuo livello attuale. Tocca qui per vedere progressi e ricompense.',
        notificationsTitle: 'Controlla le notifiche',
        notificationsBody: 'La campanella raccoglie aggiornamenti importanti, attivita degli amici, sfide e promemoria.',
        friendsTitle: 'Allenati con i tuoi amici',
        friendsBody: 'Apri Amici per connetterti con membri della palestra, confrontare i progressi e iniziare sfide.',
        repyAiTitle: 'Chiedi a RepyGames',
        repyAiBody: 'Usa RepyGames per un aiuto rapido di coaching e consigli intelligenti quando disponibile.',
        shopTitle: 'Apri lo shop',
        shopBody: 'Lo Shop raccogliera gear, offerte e futuri upgrade dell app.',
        nutritionTitle: 'Nutri i tuoi risultati',
        nutritionBody: 'Ricevi indicazioni su calorie e proteine in base al tuo obiettivo.',
        exercisesTitle: 'Impara ogni movimento',
        exercisesBody: 'Usa questa card per esplorare gli esercizi e vedere come eseguire correttamente ogni movimento.',
        booksTitle: 'Cresci con la conoscenza',
        booksBody: 'Questa card e dedicata a guide educative e libri che ti aiutano a capire meglio il tuo allenamento.',
        myPlanTabTitle: 'Vai al mio piano',
        myPlanTabBody: 'La Home e finita. Tocca Il Mio Piano nella barra app per continuare il tour sul tuo piano.',
        myPlanTabAction: 'Apri il mio piano',
      },
      de: {
        next: 'Weiter',
        skip: 'Uberspringen',
        finish: 'Verstanden',
        startHereTitle: shouldChooseWorkoutToday ? 'Aus meinem Plan wahlen' : 'Dein Workout offnen',
        startHereBody: shouldChooseWorkoutToday
          ? 'Wenn du noch keine Einheit gewahlt hast, tippe hier, um zu Mein Plan zu gehen und das heutige Workout auszuwahlen.'
          : 'Sobald die heutige Einheit gespeichert ist, tippe hier, um den vollstandigen Plan zu offnen und zu starten.',
        startHereAction: shouldChooseWorkoutToday ? 'Meinen Plan offnen' : 'Workout offnen',
        todayActionTitle: shouldChooseWorkoutToday ? 'Aus meinem Plan wahlen' : 'Hier starten',
        todayActionBody: shouldChooseWorkoutToday
          ? 'Dieser Button bringt dich direkt zu Mein Plan, damit du das heutige Workout auswahlen kannst.'
          : 'Dieser Button offnet dein gespeichertes Workout fur heute, damit du schnell starten kannst.',
        todayProgressTitle: 'Heutiger Fortschritt',
        todayProgressBody: 'Dieser Kreis zeigt, wie viel vom heutigen Workout abgeschlossen ist.',
        recoveryTitle: 'Smarter trainieren',
        recoveryBody: 'Die Erholung zeigt dir, wie bereit dein Korper vor der nachsten Einheit ist.',
        progressTitle: 'Sieh deinen Fortschritt',
        progressBody: 'Verfolge hier deine Konstanz, Leistung und Kraftentwicklung.',
        rankTitle: 'Verfolge deinen Rang',
        rankBody: 'Dein Badge und deine RP zeigen dein aktuelles Level. Tippe hier, um Rangfortschritt und Belohnungen zu sehen.',
        notificationsTitle: 'Benachrichtigungen pruefen',
        notificationsBody: 'Die Glocke sammelt wichtige Updates, Freundesaktivitaeten, Challenges und Erinnerungen.',
        friendsTitle: 'Trainiere mit deinen Leuten',
        friendsBody: 'Offne Freunde, um dich mit Gym-Mitgliedern zu verbinden, Fortschritte zu vergleichen und Challenges zu starten.',
        repyAiTitle: 'Frag RepyGames',
        repyAiBody: 'Nutze RepyGames fur schnelle Coaching-Hilfe und smarte Hinweise, sobald der Assistent verfugbar ist.',
        shopTitle: 'Shop offnen',
        shopBody: 'Im Shop findest du kunftig App-Gear, Angebote und Upgrades.',
        nutritionTitle: 'Unterstutze deine Ergebnisse',
        nutritionBody: 'Erhalte Kalorien- und Proteinempfehlungen passend zu deinem Ziel.',
        exercisesTitle: 'Lerne jede Bewegung',
        exercisesBody: 'Nutze diese Karte, um Ubungen zu durchsuchen und die richtige Ausfuhrung anzusehen.',
        booksTitle: 'Wissen ausbauen',
        booksBody: 'Diese Karte fuhrt zu Guides und Buchern, die dir helfen, dein Training besser zu verstehen.',
        myPlanTabTitle: 'Zu Mein Plan',
        myPlanTabBody: 'Home ist fertig. Tippe in der App-Leiste auf Mein Plan, um die Tour auf deinem Trainingsplan fortzusetzen.',
        myPlanTabAction: 'Mein Plan offnen',
      },
      fr: {
        next: 'Suivant',
        skip: 'Passer',
        finish: 'Compris',
        startHereTitle: shouldChooseWorkoutToday ? 'Choisir depuis Mon Plan' : 'Ouvrir ton entrainement',
        startHereBody: shouldChooseWorkoutToday
          ? 'Si tu n as pas encore choisi de seance, appuie ici pour ouvrir Mon Plan et selectionner l entrainement du jour.'
          : 'Une fois la seance du jour enregistree, appuie ici pour ouvrir le plan complet et commencer a t entrainer.',
        startHereAction: shouldChooseWorkoutToday ? 'Ouvrir Mon Plan' : 'Ouvrir l entrainement',
        todayActionTitle: shouldChooseWorkoutToday ? 'Choisir depuis Mon Plan' : 'Commencer ici',
        todayActionBody: shouldChooseWorkoutToday
          ? 'Ce bouton t emmene directement vers Mon Plan pour selectionner l entrainement du jour.'
          : 'Ce bouton ouvre l entrainement enregistre pour aujourd hui afin de demarrer vite.',
        todayProgressTitle: 'Progression du jour',
        todayProgressBody: 'Ce cercle montre la part de l entrainement du jour deja terminee.',
        recoveryTitle: 'Entraine-toi intelligemment',
        recoveryBody: 'La recuperation montre a quel point ton corps est pret avant la prochaine seance.',
        progressTitle: 'Observe ta progression',
        progressBody: 'Suis ici ta regularite, tes performances et tes progres en force.',
        rankTitle: 'Suis ton rang',
        rankBody: 'Ton badge et tes RP affichent ton niveau actuel. Appuie ici pour voir ta progression et tes recompenses.',
        notificationsTitle: 'Consulte les notifications',
        notificationsBody: 'La cloche garde les mises a jour importantes, activites d amis, defis et rappels a portee de main.',
        friendsTitle: 'Entraine-toi avec ton cercle',
        friendsBody: 'Ouvre Amis pour te connecter avec les membres de la salle, comparer les progres et lancer des defis.',
        repyAiTitle: 'Demande a RepyGames',
        repyAiBody: 'Utilise RepyGames pour une aide coaching rapide et des conseils intelligents quand l assistant est disponible.',
        shopTitle: 'Ouvre la boutique',
        shopBody: 'La Boutique accueillera les equipements, offres et futures ameliorations de l app.',
        nutritionTitle: 'Alimente tes resultats',
        nutritionBody: 'Recois des reperes de calories et de proteines adaptes a ton objectif.',
        exercisesTitle: 'Apprends chaque mouvement',
        exercisesBody: 'Utilise cette carte pour parcourir les exercices et voir comment bien executer chaque mouvement.',
        booksTitle: 'Developpe tes connaissances',
        booksBody: 'Cette carte te mene vers des guides et des livres pour mieux comprendre ton entrainement.',
        myPlanTabTitle: 'Va vers Mon Plan',
        myPlanTabBody: 'La Home est terminee. Appuie sur Mon Plan dans la barre app pour continuer la visite sur ton programme.',
        myPlanTabAction: 'Ouvrir Mon Plan',
      },
    }),
    [language, shouldChooseWorkoutToday],
  );
  const homeCoachmarkSteps = useMemo<CoachmarkStep[]>(
    () => [
      {
        id: 'header',
        targetId: 'home_header_card',
        title: pickLanguage(language, {
          en: 'This is your home header',
          ar: '\u0647\u0630\u0647 \u0628\u0637\u0627\u0642\u0629 \u0627\u0644\u0628\u062f\u0627\u064a\u0629',
          it: 'Questa e la tua intestazione home',
          de: 'Das ist dein Home-Header',
          fr: 'Voici ton accueil',
        }),
        body: pickLanguage(language, {
          en: 'This top card is the start of your Home page and also opens your profile area.',
          ar: '\u0645\u0646 \u0647\u0646\u0627 \u062a\u0631\u0649 \u0635\u0641\u062d\u062a\u0643 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629 \u0628\u0633\u0631\u0639\u0629 \u0648\u064a\u0645\u0643\u0646\u0643 \u0641\u062a\u062d \u0645\u0644\u0641\u0643 \u0627\u0644\u0634\u062e\u0635\u064a \u0645\u0646 \u0627\u0644\u0623\u0639\u0644\u0649.',
          it: 'Questa card in alto e l\'inizio della tua Home e ti permette anche di aprire il profilo.',
          de: 'Diese obere Karte ist der Start deiner Home-Seite und offnet auch deinen Profilbereich.',
          fr: 'Cette carte lance ta Home et ouvre aussi ton espace profil.',
        }),
        placement: 'bottom',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 24,
      },
      {
        id: 'rank',
        targetId: 'home_rank_button',
        title: coachmarkCopy.rankTitle,
        body: coachmarkCopy.rankBody,
        placement: 'bottom',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 16,
      },
      {
        id: 'notifications',
        targetId: 'home_notifications_button',
        title: coachmarkCopy.notificationsTitle,
        body: coachmarkCopy.notificationsBody,
        placement: 'bottom',
        shape: 'circle',
        padding: 8,
      },
      {
        id: 'today_gradient',
        targetId: 'home_today_plan_gradient',
        title: pickLanguage(language, {
          en: 'This is your workout hero',
          ar: '\u0647\u0630\u0647 \u0648\u0627\u062c\u0647\u0629 \u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u064a\u0648\u0645',
          it: 'Questa e la tua area allenamento',
          de: 'Das ist dein Workout-Bereich',
        }),
        body: pickLanguage(language, {
          en: 'This quick hero area leads you to choose today\'s workout or open the workout plan you already saved.',
          ar: '\u0647\u0630\u0647 \u0627\u0644\u0648\u0627\u062c\u0647\u0629 \u0627\u0644\u0633\u0631\u064a\u0639\u0629 \u062a\u0642\u0648\u062f\u0643 \u0625\u0644\u0649 \u0627\u062e\u062a\u064a\u0627\u0631 \u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u064a\u0648\u0645 \u0623\u0648 \u0641\u062a\u062d \u062e\u0637\u0629 \u0627\u0644\u062a\u0645\u0631\u064a\u0646 \u0627\u0644\u0645\u062d\u0641\u0648\u0638\u0629.',
          it: 'Questa area rapida ti porta a scegliere l\'allenamento di oggi oppure ad aprire il piano che hai gia salvato.',
          de: 'Dieser schnelle Bereich fuhrt dich dazu, das heutige Workout auszuwahlen oder deinen bereits gespeicherten Plan zu offnen.',
        }),
        placement: 'bottom',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 24,
      },
      {
        id: 'today_plan',
        targetId: 'home_today_plan_card',
        title: coachmarkCopy.startHereTitle,
        body: coachmarkCopy.startHereBody,
        placement: 'bottom',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 24,
      },
      {
        id: 'today_action',
        targetId: 'home_today_plan_action',
        title: coachmarkCopy.todayActionTitle,
        body: coachmarkCopy.todayActionBody,
        placement: 'top',
        shape: 'pill',
        padding: 8,
      },
      {
        id: 'today_progress',
        targetId: 'home_today_plan_progress',
        title: coachmarkCopy.todayProgressTitle,
        body: coachmarkCopy.todayProgressBody,
        placement: 'top',
        shape: 'circle',
        padding: 8,
      },
      {
        id: 'friends',
        targetId: 'home_friends_card',
        title: coachmarkCopy.friendsTitle,
        body: coachmarkCopy.friendsBody,
        placement: 'top',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 22,
      },
      {
        id: 'repy_ai',
        targetId: 'home_repy_ai_card',
        title: coachmarkCopy.repyAiTitle,
        body: coachmarkCopy.repyAiBody,
        placement: 'top',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 20,
      },
      {
        id: 'shop',
        targetId: 'home_shop_card',
        title: coachmarkCopy.shopTitle,
        body: coachmarkCopy.shopBody,
        placement: 'top',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 20,
      },
      {
        id: 'exercises',
        targetId: 'home_learning_exercises_card',
        title: coachmarkCopy.exercisesTitle,
        body: coachmarkCopy.exercisesBody,
        placement: 'top',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 20,
      },
      {
        id: 'nutrition',
        targetId: 'home_nutrition_card',
        title: coachmarkCopy.nutritionTitle,
        body: coachmarkCopy.nutritionBody,
        placement: 'top',
        shape: 'rounded',
        padding: 8,
        cornerRadius: 20,
      },
      {
        id: 'my_plan_tab',
        targetId: 'nav_workout',
        title: coachmarkCopy.myPlanTabTitle,
        body: coachmarkCopy.myPlanTabBody,
        placement: 'top',
        shape: 'pill',
        padding: 8,
        targetActionLabel: coachmarkCopy.myPlanTabAction,
      },
    ],
    [coachmarkCopy, language],
  );
  const activeCoachmarkSteps = homeCoachmarkSteps;
  const activeCoachmarkStep = activeCoachmarkSteps[coachmarkStepIndex] || null;
  const isCoachmarkOpen = coachmarkMode !== null && !!activeCoachmarkStep;
  const rankKey = String(rankName || '').trim().toLowerCase();
  const rankNameDisplay = pickLanguage(language, {
    en: rankName,
    ar: ({
      bronze: '\u0628\u0631\u0648\u0646\u0632\u064a',
      silver: '\u0641\u0636\u064a',
      gold: '\u0630\u0647\u0628\u064a',
      platinum: '\u0628\u0644\u0627\u062a\u064a\u0646\u064a',
      diamond: '\u0623\u0644\u0645\u0627\u0633\u064a',
      elite: '\u0646\u062e\u0628\u0648\u064a',
    } as Record<string, string>)[rankKey] || rankName,
    it: ({
      bronze: 'Bronzo',
      silver: 'Argento',
      gold: 'Oro',
      platinum: 'Platino',
      diamond: 'Diamante',
      elite: 'Elite',
    } as Record<string, string>)[rankKey] || rankName,
    de: ({
      bronze: 'Bronze',
      silver: 'Silber',
      gold: 'Gold',
      platinum: 'Platin',
      diamond: 'Diamant',
      elite: 'Elite',
    } as Record<string, string>)[rankKey] || rankName,
  });

  const updateRecovery = (value: number) => {
    const next = clampPercent(value);
    setOverallRecovery(next);
    localStorage.setItem(homeMetricKeys.homeRecovery, String(next));
  };

  const updateWorkoutProgress = (value: number) => {
    const next = clampPercent(value);
    setWorkoutProgress(next);
    localStorage.setItem(homeMetricKeys.homeWorkoutProgress, String(next));
  };

  const closeCoachmarks = () => {
    setCoachmarkMode(null);
    setCoachmarkStepIndex(0);
  };

  const handleCoachmarkNext = () => {
    if (!activeCoachmarkStep) return;

    const isLastStep = coachmarkStepIndex >= activeCoachmarkSteps.length - 1;
    if (isLastStep) {
      return;
    }

    patchCoachmarkProgress(coachmarkStorageOptions, (current) => ({
      currentStep: coachmarkMode === 'main' ? coachmarkStepIndex + 1 : current.currentStep,
      seenSteps: {
        ...current.seenSteps,
        [activeCoachmarkStep.id]: true,
      },
    }));

    setCoachmarkStepIndex((current) => Math.min(current + 1, activeCoachmarkSteps.length - 1));
  };

  const handleCoachmarkFinish = () => {
    if (!activeCoachmarkStep) return;

    patchCoachmarkProgress(coachmarkStorageOptions, (current) => ({
      completed: true,
      dismissed: false,
      currentStep: Math.max(homeCoachmarkSteps.length - 1, 0),
      seenSteps: {
        ...current.seenSteps,
        [activeCoachmarkStep.id]: true,
      },
    }));

    closeCoachmarks();
    if (guidedTourActive) onGuidedTourComplete?.();
  };

  const handleCoachmarkSkip = () => {
    patchCoachmarkProgress(coachmarkStorageOptions, {
      dismissed: true,
      currentStep: coachmarkStepIndex,
    });

    closeCoachmarks();
    if (guidedTourActive) onGuidedTourDismiss?.();
  };

  const handleCoachmarkTargetAction = () => {
    if (activeCoachmarkStep?.id !== 'my_plan_tab') return;
    handleCoachmarkFinish();
  };

  useEffect(() => {
    setView('main');
    setSelectedExercise(null);
    setSelectedCoach(null);
    setSelectedFriend(null);
  }, [resetSignal]);

  useEffect(() => {
    if (!requestedView) return;
    setView(requestedView);
    onRequestedViewConsumed?.();
  }, [onRequestedViewConsumed, requestedView]);

  useEffect(() => {
    if (view !== 'main' || isHomeLoading) return;
    if (hasTrackedHomeVisitRef.current) return;

    hasTrackedHomeVisitRef.current = true;
    incrementCoachmarkVisitCount(coachmarkStorageOptions);
  }, [
    coachmarkStorageOptions,
    isHomeLoading,
    view,
  ]);

  useEffect(() => {
    if (view !== 'main' || isHomeLoading || isCoachmarkOpen) {
      return;
    }

    const timer = window.setTimeout(() => {
      const progress = readCoachmarkProgress(coachmarkStorageOptions);
      const canShowMainOnboarding =
        guidedTourActive
        && !progress.completed
        && !progress.dismissed
        && hasCoachmarkTargets(homeCoachmarkSteps);

      if (canShowMainOnboarding) {
        setCoachmarkStepIndex(Math.min(progress.currentStep, homeCoachmarkSteps.length - 1));
        setCoachmarkMode('main');
      }
    }, 460);

    return () => window.clearTimeout(timer);
  }, [
    coachmarkStorageOptions,
    guidedTourActive,
    homeCoachmarkSteps,
    isCoachmarkOpen,
    isHomeLoading,
    view,
  ]);

  useEffect(() => {
    if (view === 'shop') {
      return undefined;
    }

    let isMounted = true;
    const userName = currentUser.name || 'Moha';
    
    setGreeting(userName);

    const applyProgramSnapshot = (programData: any) => {
      const weeklyWorkouts = Array.isArray(programData?.currentWeekWorkouts)
        ? programData.currentWeekWorkouts
        : Array.isArray(programData?.workouts)
          ? programData.workouts
          : [];
      const normalizedWeekPlan = buildWeekPlanWorkoutChoices(weeklyWorkouts, language);
      const storedSelection = readTodayWorkoutSelection(workoutStorageScope);
      const matchedSelection = storedSelection
        ? normalizedWeekPlan.find((workout) => workout.key === storedSelection.workoutKey) || null
        : null;

      setUserProgram({ ...(programData || {}), workouts: weeklyWorkouts });
      setWeekPlanWorkouts(normalizedWeekPlan);
      if (storedSelection && !matchedSelection) {
        clearTodayWorkoutSelection(workoutStorageScope);
      }
      setTodayWorkoutSelection(matchedSelection ? storedSelection : null);
    };

    const applyRecoverySnapshot = (data: any) => {
      if (typeof data?.overallRecovery === 'number') {
        updateRecovery(data.overallRecovery);
        return;
      }

      if (Array.isArray(data?.recovery) && data.recovery.length > 0) {
        const avg = data.recovery.reduce((sum: number, entry: any) => sum + (Number(entry.score) || 0), 0) / data.recovery.length;
        updateRecovery(avg);
        return;
      }

      updateRecovery(100);
    };

    const cachedProgram = currentUserId
      ? readOfflineCacheValue<any>(offlineCacheKeys.userProgram(currentUserId))
      : null;
    const cachedProgress = currentUserId
      ? readOfflineCacheValue<any>(offlineCacheKeys.programProgress(currentUserId))
      : null;
    const cachedRecovery = currentUserId
      ? readOfflineCacheValue<any>(offlineCacheKeys.recoveryStatus(currentUserId))
      : null;

    if (cachedProgram) {
      applyProgramSnapshot(cachedProgram);
    }

    if (cachedProgress?.summary) {
      setProgramProgress(cachedProgress.summary || null);
    }

    if (cachedRecovery) {
      applyRecoverySnapshot(cachedRecovery);
    }

    const hasCachedHomeSnapshot = !!(
      cachedProgram
      || cachedProgress?.summary
      || cachedRecovery
    );
    if (!currentUserId || hasCachedHomeSnapshot) {
      setIsHomeLoading(false);
    }

    // Fetch user program
    const fetchProgram = async () => {
      setExtraTodayExercises(loadTodayExtraExercises(workoutStorageKeys));
      setStoredTodayExerciseCount(loadTodayExerciseCount(workoutStorageKeys));
      {
        const snapshotState = loadTodayExerciseSnapshotState(workoutStorageKeys);
        setStoredTodayExerciseSnapshot(snapshotState.exercises);
        setHasStoredTodayExerciseSnapshot(snapshotState.hasSnapshot);
      }
      if (!currentUserId) {
        setUserProgram({ workouts: [] });
        setWeekPlanWorkouts([]);
        setTodayWorkoutSelection(null);
        setTodayWorkout('Rest Day');
        setTodayWorkoutData(null);
        setStoredTodayExerciseSnapshot([]);
        setHasStoredTodayExerciseSnapshot(false);
        return;
      }

      try {
        const programData = await api.getUserProgram(currentUserId);
        applyProgramSnapshot(programData);
      } catch (error) {
        console.error('Failed to fetch user program:', error);
        setUserProgram({ workouts: [] });
        setWeekPlanWorkouts([]);
        setTodayWorkout('Rest Day');
        setTodayWorkoutData(null);
      }
    };
    const fetchProgramProgress = async () => {
      if (!currentUserId) return;
      try {
        const progress = await api.getProgramProgress(currentUserId);
        setProgramProgress(progress?.summary || null);
      } catch (error) {
        console.error('Failed to fetch program progress:', error);
      }
    };
    // Fetch recovery status from API (same data shown on the recovery page)
    const fetchRecovery = async () => {
      const user = JSON.parse(localStorage.getItem('appUser') || localStorage.getItem('user') || '{}');
      if (!user.id) {
        updateRecovery(100);
        return;
      }

      try {
        const data = await api.getRecoveryStatus(user.id);
        applyRecoverySnapshot(data);
      } catch (error) {
        console.error('Failed to fetch recovery status:', error);
      }
    };
    
    const loadInitialHomeData = async () => {
      const shouldWaitForProgram = !!currentUserId && !hasCachedHomeSnapshot;
      if (shouldWaitForProgram) {
        setIsHomeLoading(true);
      }

      const programPromise = fetchProgram();
      const progressPromise = fetchProgramProgress();
      const recoveryPromise = fetchRecovery();

      if (shouldWaitForProgram) {
        await programPromise;
      }

      if (isMounted) {
        setIsHomeLoading(false);
      }

      void Promise.allSettled([
        programPromise,
        progressPromise,
        recoveryPromise,
      ]);
    };
    void loadInitialHomeData();
    
    const handleRecoveryUpdated = () => {
      void fetchRecovery();
    };
    window.addEventListener('recovery-updated', handleRecoveryUpdated);

    const handleWorkoutProgressUpdated = () => {
      const savedDate = localStorage.getItem(workoutStorageKeys.workoutDate);
      if (savedDate && savedDate !== todayKey) {
        updateWorkoutProgress(0);
        return;
      }
      const cachedProgress = readCachedPercent(homeMetricKeys.homeWorkoutProgress, workoutProgress);
      updateWorkoutProgress(cachedProgress);
    };
    window.addEventListener('workout-progress-updated', handleWorkoutProgressUpdated);

    const handleExtraExercisesUpdated = () => {
      setExtraTodayExercises(loadTodayExtraExercises(workoutStorageKeys));
      setStoredTodayExerciseCount(loadTodayExerciseCount(workoutStorageKeys));
      const snapshotState = loadTodayExerciseSnapshotState(workoutStorageKeys);
      setStoredTodayExerciseSnapshot(snapshotState.exercises);
      setHasStoredTodayExerciseSnapshot(snapshotState.hasSnapshot);
    };
    window.addEventListener('workout-extra-exercises-updated', handleExtraExercisesUpdated);

    const handleProgramUpdated = () => {
      void fetchProgram();
      void fetchProgramProgress();
    };
    window.addEventListener('program-updated', handleProgramUpdated);

    const handleGamificationUpdated = () => {
      void fetchProgramProgress();
    };
    window.addEventListener('gamification-updated', handleGamificationUpdated);

    const handleTodayWorkoutSelectionUpdated = () => {
      setTodayWorkoutSelection(readTodayWorkoutSelection(workoutStorageScope));
    };
    window.addEventListener(TODAY_WORKOUT_SELECTION_UPDATED_EVENT, handleTodayWorkoutSelectionUpdated);

    // Check for recovery updates every 2 seconds
    const recoveryInterval = setInterval(() => {
      if (localStorage.getItem('recoveryNeedsUpdate') === 'true') {
        localStorage.removeItem('recoveryNeedsUpdate');
        void fetchRecovery();
      }
    }, 2000);

    // Keep score fresh even without explicit user actions.
    const periodicRecoveryRefresh = setInterval(() => {
      void fetchRecovery();
    }, 60 * 1000);

    const progressRefresh = setInterval(() => {
      void fetchProgramProgress();
    }, 15 * 1000);

    return () => {
      isMounted = false;
      window.removeEventListener('recovery-updated', handleRecoveryUpdated);
      window.removeEventListener('workout-progress-updated', handleWorkoutProgressUpdated);
      window.removeEventListener('workout-extra-exercises-updated', handleExtraExercisesUpdated);
      window.removeEventListener('program-updated', handleProgramUpdated);
      window.removeEventListener('gamification-updated', handleGamificationUpdated);
      window.removeEventListener(TODAY_WORKOUT_SELECTION_UPDATED_EVENT, handleTodayWorkoutSelectionUpdated);
      clearInterval(recoveryInterval);
      clearInterval(periodicRecoveryRefresh);
      clearInterval(progressRefresh);
    };
  }, [currentUser.name, currentUserId, language, view, workoutStorageScope]);

  useEffect(() => {
    if (selectedTodayWorkout) {
      setTodayWorkout(selectedTodayWorkout.workoutName);
      setTodayWorkoutData({
        workout_name: selectedTodayWorkout.workoutName,
        workout_type: selectedTodayWorkout.workoutType,
        estimated_duration_minutes: selectedTodayWorkout.estimatedDurationMinutes,
        exercises: selectedTodayWorkout.exercises,
        dayLabel: selectedTodayWorkout.dayLabel,
      });
      return;
    }

    if (weekPlanWorkouts.length > 0) {
      setTodayWorkout('');
      setTodayWorkoutData(null);
      updateWorkoutProgress(0);
      return;
    }

    setTodayWorkout('Rest Day');
    setTodayWorkoutData(null);
  }, [selectedTodayWorkout, weekPlanWorkouts]);

  useEffect(() => {
    if (view === 'shop') {
      return undefined;
    }

    if (!todayWorkoutData || todayWorkout === 'Rest Day') {
      if (todayWorkout === 'Rest Day') updateWorkoutProgress(100);
      return;
    }

    const normalizeExerciseName = (name: string) => String(name || '').trim().toLowerCase();

    const getLocalWorkoutState = () => {
      const user = readStoredUser();
      const storageKeys = getWorkoutStorageKeys(user);
      const today = new Date().toDateString();
      const savedDate = localStorage.getItem(storageKeys.workoutDate);
      if (savedDate && savedDate !== today) {
        return {
          hasTodayState: false,
          hasLocalData: false,
          completedExercises: new Set<string>(),
          exerciseSets: {} as Record<string, any[]>,
        };
      }

      const raw = localStorage.getItem(storageKeys.completedExercises);
      let completedExercises = new Set<string>();
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            completedExercises = new Set(parsed.map((name: string) => normalizeExerciseName(name)));
          }
        } catch {
          completedExercises = new Set<string>();
        }
      }

      let exerciseSets: Record<string, any[]> = {};
      const rawSets = localStorage.getItem(storageKeys.exerciseSets);
      if (rawSets) {
        try {
          const parsedSets = JSON.parse(rawSets);
          if (parsedSets && typeof parsedSets === 'object') {
            exerciseSets = parsedSets;
          }
        } catch {
          exerciseSets = {};
        }
      }

      return {
        hasTodayState: true,
        hasLocalData: Object.keys(exerciseSets).length > 0 || completedExercises.size > 0,
        completedExercises,
        exerciseSets,
      };
    };

    const calculateProgress = async () => {
      const user = JSON.parse(localStorage.getItem('appUser') || localStorage.getItem('user') || '{}');
      const userId = user.id;

      const exercises = normalizeTodayWorkoutExercises(todayWorkoutData.exercises) as Array<{
        exerciseName?: string;
        exercise_name?: string;
        name?: string;
        sets?: number;
        target_sets?: number;
      }>;

      if (exercises.length === 0) {
        updateWorkoutProgress(0);
        return;
      }

      const plannedSetTargets = new Map<string, number>();
      exercises.forEach((ex: any) => {
        const exerciseName = normalizeExerciseName(getExerciseName(ex));
        if (!exerciseName) return;
        const plannedSets = Math.max(1, getExercisePlannedSets(ex));
        plannedSetTargets.set(exerciseName, (plannedSetTargets.get(exerciseName) || 0) + plannedSets);
      });

      const localState = getLocalWorkoutState();
      const localSetsByName = new Map<string, any[]>();
      Object.entries(localState.exerciseSets || {}).forEach(([exerciseName, setRows]) => {
        const normalizedName = normalizeExerciseName(exerciseName);
        if (!normalizedName) return;
        localSetsByName.set(normalizedName, Array.isArray(setRows) ? setRows : []);
      });

      if (!plannedSetTargets.size) {
        if (localSetsByName.size > 0) {
          let totalTargetSets = 0;
          let totalCompletedSets = 0;
          localSetsByName.forEach((setRows) => {
            const targetSets = Math.max(1, setRows.length);
            const completedSets = setRows.filter((s: any) => isSetCompleted(s)).length;
            totalTargetSets += targetSets;
            totalCompletedSets += Math.min(targetSets, completedSets);
          });
          const fallbackProgress = totalTargetSets > 0
            ? Math.min(100, Math.round((totalCompletedSets / totalTargetSets) * 100))
            : 0;
          updateWorkoutProgress(fallbackProgress);
          return;
        }
        updateWorkoutProgress(0);
        return;
      }

      const shouldUseLocalSetProgress =
        localState.hasTodayState
        && localState.hasLocalData;

      if (shouldUseLocalSetProgress) {
        let totalTargetSets = 0;
        let totalCompletedSets = 0;

        plannedSetTargets.forEach((plannedSets, exerciseName) => {
          const localSets = localSetsByName.get(exerciseName) || [];
          const completedSets = localSets.filter((s: any) => isSetCompleted(s)).length;
          const targetSets = Math.max(plannedSets, localSets.length);
          totalTargetSets += targetSets;
          totalCompletedSets += Math.min(completedSets, targetSets);
        });

        const progress = totalTargetSets > 0
          ? Math.min(100, Math.round((totalCompletedSets / totalTargetSets) * 100))
          : 0;
        updateWorkoutProgress(progress);
        return;
      }

      const plannedNames = Array.from(plannedSetTargets.keys());
      let completedCount = plannedNames.filter((name) => localState.completedExercises.has(name)).length;

      if (!userId) {
        updateWorkoutProgress(Math.min(100, Math.round((completedCount / plannedNames.length) * 100)));
        return;
      }

      try {
        const completedSets = await api.getTodayWorkoutProgress(userId);
        const completedFromApi = new Set(
          (Array.isArray(completedSets) ? completedSets : [])
            .map((s: any) => normalizeExerciseName(s.exercise_name || ''))
            .filter(Boolean),
        );
        const apiCompletedCount = plannedNames.filter((name) => completedFromApi.has(name)).length;
        completedCount = Math.max(completedCount, apiCompletedCount);

        const progress = Math.min(100, Math.round((completedCount / plannedNames.length) * 100));
        updateWorkoutProgress(progress);
      } catch (error) {
        // If API is unavailable, keep local progress so UI still updates.
        const progress = Math.min(100, Math.round((completedCount / plannedNames.length) * 100));
        updateWorkoutProgress(progress);
      }
    };

    const refreshProgress = () => {
      void calculateProgress();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refreshProgress();
      }
    };

    refreshProgress();
    window.addEventListener('focus', refreshProgress);
    window.addEventListener('storage', refreshProgress);
    window.addEventListener('gamification-updated', refreshProgress);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        refreshProgress();
      }
    }, 15000);

    return () => {
      window.removeEventListener('focus', refreshProgress);
      window.removeEventListener('storage', refreshProgress);
      window.removeEventListener('gamification-updated', refreshProgress);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(interval);
    };
  }, [currentUserId, todayWorkout, todayWorkoutData, view]);

  const homeMotionDirection = getNavigationDirection(
    view,
    previousViewRef.current,
    HOME_VIEW_ORDER,
  );

  const renderTransitionedView = (content: React.ReactNode) => (
    <ScreenTransition screenKey={view} direction={homeMotionDirection}>
      {content}
    </ScreenTransition>
  );

  const openRunoGame = async () => {
    try {
      const response: any = await api.getActiveRepyGame();
      if (response?.game) {
        setSelectedRepyGame(response.game as RepyGameLobby);
        setSelectedRepyGameId(Number(response.game.gameId || 0));
        setView('repyGameLobby');
        return;
      }
    } catch {
      // If recovery lookup fails, still let the user open player selection.
    }
    setSelectedRepyGame(null);
    setSelectedRepyGameId(null);
    setView('repyGamePlayers');
  };

  if (view === 'nutrition') {
    return renderTransitionedView(<MyNutrition onBack={() => setView('main')} />);
  }
  if (view === 'shop') {
    return renderTransitionedView(<Shop onBack={() => setView('main')} />);
  }
  if (view === 'workoutDetail') {
    if (todayWorkout === 'Rest Day' && !hasAnyTodayExercises) {
      return renderTransitionedView(
        <div className="flex flex-col items-center justify-center h-screen pb-24 px-4">
          <button
            onClick={() => setView('main')}
            className="absolute top-7 left-0 inline-flex items-center gap-2 rounded-xl surface-glass px-3 py-2 text-sm text-text-primary">
            <ArrowLeft size={16} />
            {homeCopy.back}
          </button>
          <div className="w-20 h-20 rounded-3xl bg-accent/12 border border-accent/30 flex items-center justify-center mb-6">
            <MoonStar size={36} className="text-accent" />
          </div>
          <h2 className="text-3xl font-semibold text-white mb-3">{restDayLabel}</h2>
          <p className="text-text-secondary text-sm">{homeCopy.eatWellAndRecover}</p>
        </div>
      );
    }
    
    // Get today's workout exercises
    const exercises = todayWorkoutExercises;
    const workoutDetailTitle = todayWorkout === 'Rest Day'
      ? customWorkoutLabel
      : localizeGenericWorkoutName(todayWorkout, language);
    
    return renderTransitionedView(
      <div className="pb-24 pt-4">
        <button
          onClick={() => setView('main')}
          className="inline-flex items-center gap-2 rounded-xl surface-glass px-3 py-2 text-sm text-text-primary mb-4">
          <ArrowLeft size={16} />
          {homeCopy.back}
        </button>
        <h2 className="text-2xl font-semibold text-white mb-2">{workoutDetailTitle}</h2>
        <p className="text-text-secondary text-sm mb-6">{todayWorkoutData?.workout_type}</p>
        
        <div className="space-y-3">
          {exercises.map((ex: any, i: number) => (
            <div key={i} className="surface-card rounded-2xl p-4 border border-white/15">
              <h3 className="text-base font-semibold text-white mb-2">{ex.exerciseName || ex.name}</h3>
              <div className="flex gap-4 text-xs text-text-secondary">
                <span>{ex.sets} {homeCopy.sets}</span>
                <span>{ex.reps} {homeCopy.reps}</span>
                <span>{ex.rest}s {homeCopy.rest}</span>
              </div>
              {ex.notes && <p className="text-xs text-text-tertiary mt-2">{ex.notes}</p>}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (view === 'friends')
  return renderTransitionedView(
    <FriendsList
      onBack={() => setView('main')}
      onFriendClick={(friend) => {
        setSelectedFriend(friend);
        setView('friendProfile');
      }} />);


  if (view === 'friendProfile')
  return renderTransitionedView(
    <FriendProfile
      onBack={() => setView('friends')}
      onChallenge={() => setView('friendChallenge')}
      friend={selectedFriend}
    />
  );
  if (view === 'friendChallenge') {
    return renderTransitionedView(
      <FriendChallengeScreen
        onBack={() => setView('friendProfile')}
        onExitHome={() => setView('main')}
        friendName={selectedFriend?.name}
        friendId={selectedFriend?.id}
      />
    );
  }
  if (view === 'repyGames') {
    return renderTransitionedView(
      <RepyGamesLibrary
        onBack={() => setView('main')}
        onOpenRuno={() => void openRunoGame()}
        isGirlsTheme={isGirlsTheme}
      />
    );
  }
  if (view === 'repyGamePlayers') {
    return renderTransitionedView(
      <RepyGamePlayerSelection
        currentUser={currentUser}
        onBack={() => setView('repyGames')}
        onGameCreated={(game) => {
          setSelectedRepyGame(game);
          setSelectedRepyGameId(Number(game.gameId || 0));
          setView('repyGameLobby');
        }}
        isGirlsTheme={isGirlsTheme}
      />
    );
  }
  if (view === 'repyGameLobby') {
    return renderTransitionedView(
      <RepyGameLobbyScreen
        currentUserId={currentUserId}
        gameId={selectedRepyGameId}
        initialGame={selectedRepyGame}
        onBack={() => setView('repyGames')}
        isGirlsTheme={isGirlsTheme}
      />
    );
  }
  if (view === 'coachList')
  return renderTransitionedView(<CoachList onBack={() => setView('main')} onSelectCoach={(id, name) => { setSelectedCoach({id, name}); setView('chat'); }} />);
  if (view === 'chat') return renderTransitionedView(<Messaging onBack={() => setView('coachList')} coachId={selectedCoach?.id} coachName={selectedCoach?.name} />);
  if (view === 'calculator')
  return renderTransitionedView(<Calculator onBack={() => setView('main')} />);
  if (view === 'exercises')
  return renderTransitionedView(
    <ExerciseLibrary
      onBack={() => setView('main')}
      initialFilter={exerciseLibraryFilter}
      onFilterChange={setExerciseLibraryFilter}
      onTabBarVisibilityChange={onTabBarVisibilityChange}
      onExerciseClick={(exercise) => {
        setSelectedExercise(exercise);
        setView('video');
      }} />);


  if (view === 'books') return renderTransitionedView(<BooksLibrary onBack={() => setView('main')} />);
  if (view === 'video')
  return renderTransitionedView(<ExerciseVideoScreen onBack={() => setView('exercises')} exercise={selectedExercise || undefined} />);
  if (view === 'recovery')
  return renderTransitionedView(<MuscleRecoveryScreen onBack={() => setView('main')} />);
  if (view === 'rank')
  return renderTransitionedView(<RankingsRewardsScreen onBack={() => setView('main')} />);
  if (view === 'notifications')
  return renderTransitionedView(
    <NotificationsScreen
      onBack={() => setView('main')}
      onOpenAcceptedChallenge={(challenge) => {
        setAcceptedChallengeContext(challenge);
        setView('notificationChallenge');
      }}
      onOpenRepyGame={({ gameId }) => {
        setSelectedRepyGame(null);
        setSelectedRepyGameId(gameId);
        setView('repyGameLobby');
      }}
    />
  );
  if (view === 'notificationChallenge') {
    return renderTransitionedView(
      <FriendChallengeScreen
        onBack={() => setView('notifications')}
        onExitHome={() => setView('main')}
        friendName={acceptedChallengeContext?.friendName}
        friendId={acceptedChallengeContext?.friendId}
        initialView="intro"
        directChallengeId={toFriendChallengeCardId(acceptedChallengeContext?.challengeKey)}
        currentUserPlayer="player2"
        challengeSessionId={acceptedChallengeContext?.challengeSessionId}
      />
    );
  }
  if (view === 'main' && isHomeLoading) {
    return renderTransitionedView(
      <div className="pb-24 pt-4 space-y-6 animate-pulse">
        <div className="surface-card rounded-2xl border border-white/12 px-4 py-4">
          <div className="h-8 w-40 rounded-lg bg-white/10" />
          <div className="mt-3 h-4 w-52 rounded bg-white/10" />
        </div>

        <div className="h-44 rounded-2xl surface-card border border-white/10" />
        <div className="h-48 rounded-2xl surface-card border border-white/10" />
        <div className="h-40 rounded-2xl surface-card border border-white/10" />
      </div>
    );
  }
  const homePageClassName = isGirlsTheme
    ? 'home-page home-page--girls -mx-4 min-h-[calc(100dvh-1rem)] bg-[radial-gradient(circle_at_top_left,rgba(249,178,215,0.22),transparent_34%),radial-gradient(circle_at_85%_10%,rgba(207,236,243,0.32),transparent_30%),linear-gradient(180deg,#FFF5F5_0%,#F7D6D0_52%,#FFF5F5_100%)] px-4 pb-24 pt-4 text-[#4A4A4A] sm:-mx-6 sm:px-6'
    : 'home-page pb-24 pt-4';
  const headerClassName = isGirlsTheme
    ? 'relative mb-5 cursor-pointer overflow-hidden rounded-[28px] border border-[#E2B4BD]/60 bg-white/[0.74] px-4 py-4 shadow-[0_18px_42px_rgba(226,180,189,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#F9B2D7]/75 focus-within:border-[#F9B2D7]/70'
    : 'relative mb-5 cursor-pointer overflow-hidden rounded-[28px] border border-white/10 bg-[#07101f] px-4 py-4 shadow-[0_18px_40px_rgba(0,0,0,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:border-white/15 focus-within:border-accent/25';
  const headerOverlayClassName = isGirlsTheme
    ? 'absolute inset-0 bg-[linear-gradient(90deg,rgba(255,245,245,0.76),rgba(247,214,208,0.52)),radial-gradient(circle_at_top_right,rgba(207,236,243,0.42),transparent_38%)]'
    : 'absolute inset-0 bg-[linear-gradient(90deg,rgba(7,16,31,0.84),rgba(7,16,31,0.58)),radial-gradient(circle_at_top_right,rgba(205,255,88,0.12),transparent_34%)]';
  const primaryHomeTextClass = isGirlsTheme ? 'text-[#4A4A4A]' : 'text-text-primary';
  const secondaryHomeTextClass = isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary';

  return renderTransitionedView(
    <div className={homePageClassName}>
      <ScreenSection index={0}>
        {/* Header Section */}
        <header
          data-coachmark-target="home_header_card"
          onClick={() => onNavigate('profile')}
          className={headerClassName}
        >
          <div
            className={`absolute inset-0 bg-cover bg-center ${isGirlsTheme ? 'opacity-[0.32]' : 'opacity-60'}`}
            style={{ backgroundImage: `url(${emojiProfile})` }}
            aria-hidden="true"
          />
          <div className={headerOverlayClassName} aria-hidden="true" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className={`truncate text-[15px] font-semibold leading-tight ${primaryHomeTextClass}`}>
                {homeCopy.goodMorning}, {greeting}
              </h1>
              <p className={`mt-1 text-[13px] leading-snug ${secondaryHomeTextClass}`}>
                {homeCopy.readyNextSession}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                data-coachmark-target="home_rank_button"
                onClick={(event) => {
                  event.stopPropagation();
                  setView('rank');
                }}
                className={isGirlsTheme
                  ? 'flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E2B4BD]/55 bg-white/[0.58] px-3 text-left transition-colors hover:border-[#F9B2D7]/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F9B2D7]'
                  : 'flex min-h-[48px] items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-left transition-colors hover:border-accent/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-orange-300/30 bg-orange-400/10">
                  <img src={rankBadgeImage} alt={rankNameDisplay} className="h-5 w-5 object-contain" />
                </span>
                <span className={`hidden min-w-0 text-xs font-semibold min-[360px]:block ${secondaryHomeTextClass}`}>
                  <span className={primaryHomeTextClass}>{rankNameDisplay}</span>
                  <span> - {programProgress?.totalPoints || 0} RP</span>
                </span>
              </button>

              <button
                type="button"
                aria-label="Notifications"
                data-coachmark-target="home_notifications_button"
                onClick={(event) => {
                  event.stopPropagation();
                  setView('notifications');
                }}
                className={isGirlsTheme
                  ? 'relative flex h-12 w-12 items-center justify-center rounded-full border border-[#E2B4BD]/55 bg-white/[0.58] text-[#795E67] transition-colors hover:border-[#F9B2D7]/75 hover:text-[#E2B4BD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F9B2D7]'
                  : 'relative flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-text-secondary transition-colors hover:border-accent/30 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'}
              >
                <Bell size={20} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-[0_0_14px_rgba(239,68,68,0.45)]">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>
      </ScreenSection>

      {/* Main Content Grid */}
      <div className="space-y-8">
        {/* Today's Workout */}
        <ScreenSection index={1}>
          <div onClick={handleOpenWorkoutCard} className="cursor-pointer">
            <WorkoutCard
              coachmarkTargetId="home_today_plan_card"
              coachmarkGradientTargetId="home_today_plan_gradient"
              coachmarkActionTargetId="home_today_plan_action"
              coachmarkProgressTargetId="home_today_plan_progress"
              title={workoutCardTitleDisplay}
              workoutType={todayWorkoutData?.workout_type || ''}
              estimatedDurationMinutes={todayWorkoutData?.estimated_duration_minutes ?? null}
              exercises={todayWorkoutExercises}
              exerciseCount={todayWorkoutExerciseCount}
              progress={shouldChooseWorkoutToday ? 0 : workoutProgress}
              isRestDay={isWorkoutCardRestDay}
              subtitleOverride={null}
              detailLines={workoutCardDetailLinesDisplay}
              actionLabel={workoutCardActionLabelDisplay}
              progressCaption={workoutCardProgressCaptionDisplay}
              progressDisplayLabel={workoutCardProgressDisplayLabel}
              themeVariant={isGirlsTheme ? 'girls' : 'default'}
            />
          </div>
        </ScreenSection>

        {/* Friends shortcut */}
        <ScreenSection index={2}>
          <button
            type="button"
            data-coachmark-target="home_friends_card"
            onClick={() => setView('friends')}
            className={isGirlsTheme
              ? 'group relative min-h-[96px] w-full overflow-hidden rounded-[22px] border border-[#E2B4BD]/60 bg-white/[0.74] p-3.5 text-left shadow-[0_18px_42px_rgba(226,180,189,0.20)] ring-1 ring-inset ring-white/60 transition-all duration-300 hover:-translate-y-1 hover:border-[#F9B2D7]/75 active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F9B2D7]'
              : 'group relative min-h-[96px] w-full overflow-hidden rounded-[22px] border border-white/10 bg-[#080d14] p-3.5 text-left shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-white/[0.03] transition-all duration-300 hover:-translate-y-1 hover:border-accent/25 active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'}
          >
            <div
              className={`absolute inset-0 bg-cover bg-center transition-transform duration-300 group-hover:scale-105 ${isGirlsTheme ? 'opacity-[0.34]' : 'opacity-60'}`}
              style={{ backgroundImage: `url(${emojiGymFriendsBg})` }}
              aria-hidden="true"
            />
            <div
              className={isGirlsTheme
                ? 'absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(249,178,215,0.22),transparent_36%),linear-gradient(180deg,rgba(255,245,245,0.62),rgba(247,214,208,0.48))]'
                : 'absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(205,255,88,0.14),transparent_30%),linear-gradient(180deg,rgba(7,11,17,0.28),rgba(7,11,17,0.74))]'}
              aria-hidden="true"
            />
            <div className={`absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${isGirlsTheme ? 'via-white/70' : 'via-white/25'}`} aria-hidden="true" />

            <div className="relative z-10 flex h-full items-center justify-center">
              <div className="min-w-0 text-center">
                <div className={`text-[11px] font-medium uppercase tracking-[0.16em] ${isGirlsTheme ? 'text-[#A87884]' : 'text-white/55'}`}>Community</div>
                <div className={`mt-1.5 ${isGirlsTheme ? 'truncate text-[1.9rem] font-electrolize font-bold leading-none text-[#4A4A4A]' : HOME_CARD_TITLE_CLASS}`}>
                  Friends
                </div>
                <div className={`mt-1.5 text-xs font-medium ${secondaryHomeTextClass}`}>
                  Connect with gym members
                </div>
              </div>
            </div>
          </button>
        </ScreenSection>

        <ScreenSection index={3}>
          <section className="space-y-3" aria-labelledby="home-quick-actions-title">
            <h2 id="home-quick-actions-title" className={`px-1 text-[17px] font-semibold ${primaryHomeTextClass}`}>
              {homeCopy.quickActions}
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              <HomeQuickActionButton
                label={homeCopy.repyAi}
                Icon={Bot}
                onClick={() => setView('repyGames')}
                coachmarkTargetId="home_repy_ai_card"
                isGirlsTheme={isGirlsTheme}
                tone="lime"
              />
              <HomeQuickActionButton
                label={homeCopy.shop}
                Icon={ShoppingBag}
                onClick={() => setIsComingSoonOpen(true)}
                coachmarkTargetId="home_shop_card"
                isGirlsTheme={isGirlsTheme}
                tone="amber"
                peekVariant="books"
              />
              <HomeQuickActionButton
                label={homeCopy.library}
                Icon={BookOpen}
                onClick={() => setView('exercises')}
                coachmarkTargetId="home_learning_exercises_card"
                isGirlsTheme={isGirlsTheme}
                tone="sky"
                peekVariant="gym"
              />
              <HomeQuickActionButton
                label={homeCopy.nutrition}
                Icon={Apple}
                onClick={() => setView('nutrition')}
                coachmarkTargetId="home_nutrition_card"
                isGirlsTheme={isGirlsTheme}
                tone="rose"
                peekVariant="nutrition"
              />
            </div>
          </section>
        </ScreenSection>

      </div>
      <CoachmarkOverlay
        isOpen={isCoachmarkOpen}
        step={activeCoachmarkStep}
        stepIndex={coachmarkStepIndex}
        totalSteps={activeCoachmarkSteps.length}
        nextLabel={coachmarkCopy.next}
      finishLabel={coachmarkCopy.finish}
      skipLabel={coachmarkCopy.skip}
      onNext={handleCoachmarkNext}
      onFinish={handleCoachmarkFinish}
      onSkip={handleCoachmarkSkip}
      onTargetAction={activeCoachmarkStep?.id === 'my_plan_tab' ? handleCoachmarkTargetAction : null}
      themeVariant={isGirlsTheme ? 'girls' : 'default'}
    />
    {isComingSoonOpen ? (
      <div
        className={isGirlsTheme
          ? 'fixed inset-0 z-[150] flex items-center justify-center bg-[#4A4A4A]/35 px-4 backdrop-blur-sm'
          : 'fixed inset-0 z-[150] flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm'}
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-coming-soon-title"
        onClick={() => setIsComingSoonOpen(false)}
      >
        <div
          className={isGirlsTheme
            ? 'w-full max-w-sm rounded-[28px] border border-[#E2B4BD]/60 bg-[#FFF5F5] p-6 text-center shadow-[0_24px_80px_rgba(226,180,189,0.32)]'
            : 'w-full max-w-sm rounded-[28px] border border-accent/25 bg-[#080d14] p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.45)]'}
          onClick={(event) => event.stopPropagation()}
        >
          <div className={isGirlsTheme
            ? 'mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-[#E2B4BD]/60 bg-[#F9B2D7]/25'
            : 'mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-accent/30 bg-accent/10'}>
            <img src={emojiShop} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
          </div>
          <h2 id="home-coming-soon-title" className={`mt-5 text-2xl font-electrolize ${primaryHomeTextClass}`}>
            {homeCopy.comingSoon}
          </h2>
          <p className={`mt-2 text-sm leading-6 ${secondaryHomeTextClass}`}>
            {homeCopy.shop}
          </p>
          <button
            type="button"
            onClick={() => setIsComingSoonOpen(false)}
            className={isGirlsTheme
              ? 'mt-6 w-full rounded-xl bg-[#E2B4BD] px-5 py-3.5 font-marker font-semibold tracking-[0.08em] text-[#4A4A4A] transition hover:bg-[#F9B2D7]'
              : 'mt-6 w-full rounded-xl bg-accent px-5 py-3.5 font-marker font-semibold tracking-[0.08em] text-black transition hover:bg-accent/90'}
          >
            {homeCopy.ok}
          </button>
        </div>
      </div>
    ) : null}
    </div>);

}


