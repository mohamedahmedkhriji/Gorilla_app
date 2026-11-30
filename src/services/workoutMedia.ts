import { Capacitor } from '@capacitor/core';

const EMULATOR_HOST_API_ORIGIN = 'http://10.0.2.2:5001';

const isNativeCapacitorWebView = () =>
  typeof window !== 'undefined' && Capacitor.isNativePlatform();

const normalizeNativeLocalhostUrl = (url: string) => {
  if (!isNativeCapacitorWebView()) return url;
  return url
    .replace(/^https?:\/\/localhost(?::\d+)?(?=\/|$)/i, EMULATOR_HOST_API_ORIGIN)
    .replace(/^https?:\/\/127\.0\.0\.1(?::\d+)?(?=\/|$)/i, EMULATOR_HOST_API_ORIGIN);
};

const DEFAULT_API_ORIGIN =
  typeof window !== 'undefined'
    ? isNativeCapacitorWebView()
      ? EMULATOR_HOST_API_ORIGIN
      : `${window.location.protocol}//${window.location.hostname}:5001`
    : 'http://localhost:5001';

const API_BASE_URL = normalizeNativeLocalhostUrl(
  import.meta.env.VITE_API_URL || `${DEFAULT_API_ORIGIN}/api`,
).replace(/\/+$/, '');

const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, '');

export const getLocalMediaUrl = (storagePath: string) => {
  const clean = String(storagePath || '').replace(/^\/+/, '').trim();
  if (!clean) return '';
  return `${API_BASE_URL}/media/${clean.split('/').map(encodeURIComponent).join('/')}`;
};

export const getAppAssetUrl = (assetPath: string) => {
  const clean = String(assetPath || '').replace(/^\/+/, '').replace(/^assets\//i, '').trim();
  if (!clean) return '';
  return getLocalMediaUrl(`assets/${clean}`);
};

export const injectAppFontFaces = () => {
  if (typeof document === 'undefined' || document.getElementById('app-font-faces')) return;

  const fontFaces = [
    { family: 'RepSet Brand', file: 'Pacifico-Regular.ttf' },
    { family: 'Permanent Marker', file: 'PermanentMarker-Regular.ttf' },
    { family: 'Indie Flower', file: 'IndieFlower-Regular.ttf' },
    { family: 'Amiri Quran', file: 'AmiriQuran-Regular.ttf' },
    { family: 'Electrolize', file: 'Electrolize-Regular.ttf' },
    {
      family: 'App Numbers',
      file: 'Electrolize-Regular.ttf',
      unicodeRange: 'U+0023-0025, U+002B-002D, U+002C-003A',
    },
  ];

  const css = fontFaces
    .map(
      ({ family, file, unicodeRange }) => `@font-face {
  font-family: '${family}';
  src: url('${getAppAssetUrl(`fents/${file}`)}') format('truetype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;${unicodeRange ? `\n  unicode-range: ${unicodeRange};` : ''}
}`,
    )
    .join('\n\n');

  const style = document.createElement('style');
  style.id = 'app-font-faces';
  style.textContent = css;
  document.head.appendChild(style);
};

export const resolveApiMediaUrl = (url: string) => {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/api/')) {
    return `${API_ORIGIN}${raw}`;
  }
  return raw;
};

const normalizeWorkoutMediaKey = (value?: string | null) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const CATEGORY_MEDIA_PATHS: Record<string, string> = {
  abs: 'intro/abs.mp4',
  adductors: 'intro/Adductors.mp4',
  back: 'intro/Back.mp4',
  biceps: 'intro/Biceps.mp4',
  calves: 'intro/Calves.mp4',
  chest: 'intro/chest.mp4',
  glutes: 'intro/Glutes.mp4',
  hamstrings: 'intro/Hamstrings.mp4',
  quadriceps: 'intro/Quadriceps.mp4',
  shoulders: 'intro/Shoulders.mp4',
  triceps: 'intro/Triceps.mp4',
};

export type WorkoutMediaAsset = {
  fileName: string;
  normalizedName: string;
  storagePath: string;
  url: string;
  mediaType: 'video';
};

export const WORKOUT_CATEGORY_MEDIA: WorkoutMediaAsset[] = Object.entries(CATEGORY_MEDIA_PATHS)
  .map(([normalizedName, storagePath]) => ({
    fileName: storagePath.split('/').pop() || storagePath,
    normalizedName,
    storagePath,
    url: getLocalMediaUrl(storagePath),
    mediaType: 'video' as const,
  }));

export const WORKOUT_CARDIO_MEDIA = {
  male: {
    fileName: 'cardio man.mp4',
    storagePath: 'video/cardio/cardio man.mp4',
    url: getLocalMediaUrl('video/cardio/cardio man.mp4'),
    mediaType: 'video' as const,
  },
  female: {
    fileName: 'cardio woman.mp4',
    storagePath: 'video/cardio/cardio woman.mp4',
    url: getLocalMediaUrl('video/cardio/cardio woman.mp4'),
    mediaType: 'video' as const,
  },
};

export const getWorkoutCategoryMedia = (muscle?: string | null) => {
  const key = normalizeWorkoutMediaKey(muscle);
  if (!key) return null;
  return (
    WORKOUT_CATEGORY_MEDIA.find((asset) => asset.normalizedName === key)
    || WORKOUT_CATEGORY_MEDIA.find((asset) => key.includes(asset.normalizedName) || asset.normalizedName.includes(key))
    || null
  );
};

export const getWorkoutCardioGuideMedia = (preferredAudience?: string | null) => {
  const key = normalizeWorkoutMediaKey(preferredAudience);
  return key === 'female' || key === 'woman' || key === 'women' || key === 'femme' || key === 'girl' || key === 'girls'
    ? WORKOUT_CARDIO_MEDIA.female
    : WORKOUT_CARDIO_MEDIA.male;
};
