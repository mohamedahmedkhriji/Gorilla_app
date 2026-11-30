import { type BodyMapLevels, type BodyMapMuscle } from './muscle-map';

export type SkinToneId = 'fair' | 'natural' | 'tan' | 'deep';

export type SkinTonePreset = {
  id: SkinToneId;
  label: string;
  swatch: string;
  /** RGB multipliers applied to skin pixels while preserving dark athletic wear */
  rgbScale: [number, number, number];
  gamma: number;
};

export const SKIN_TONE_PRESETS: SkinTonePreset[] = [
  { id: 'fair', label: 'Fair', swatch: '#f3d1bd', rgbScale: [1.14, 1.11, 1.1], gamma: 0.9 },
  { id: 'natural', label: 'Natural', swatch: '#d9a483', rgbScale: [1.0, 1.0, 1.0], gamma: 1.0 },
  { id: 'tan', label: 'Tan', swatch: '#b57853', rgbScale: [0.85, 0.77, 0.71], gamma: 1.12 },
  { id: 'deep', label: 'Deep', swatch: '#6e422b', rgbScale: [0.56, 0.46, 0.4], gamma: 1.28 },
];

export type MuscleZoneBox = {
  muscle: BodyMapMuscle;
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  ry: number;
  rz: number;
  mirrorX?: boolean;
  minNz?: number;
  maxNz?: number;
};

/**
 * Anatomical muscle regions calibrated to the normalized Meshy male/female A-pose GLBs
 * (centered at origin, Y from -0.95 feet to +0.95 head, facing +Z).
 */
export const BODY_MAP_3D_ZONES: MuscleZoneBox[] = [
  // Neck / Traps
  { muscle: 'trapezius', cx: 0, cy: 0.56, cz: -0.04, rx: 0.16, ry: 0.085, rz: 0.14, maxNz: 0.45 },

  // Shoulders (Deltoids)
  { muscle: 'deltoids', cx: 0.225, cy: 0.47, cz: -0.05, rx: 0.078, ry: 0.072, rz: 0.11, mirrorX: true },

  // Chest (Pectorals)
  { muscle: 'chest', cx: 0.09, cy: 0.40, cz: 0.065, rx: 0.115, ry: 0.092, rz: 0.105, mirrorX: true, minNz: 0.1 },

  // Upper Back / Lats
  { muscle: 'upper-back', cx: 0.09, cy: 0.37, cz: -0.075, rx: 0.145, ry: 0.14, rz: 0.11, mirrorX: true, maxNz: -0.08 },

  // Serratus
  { muscle: 'serratus', cx: 0.15, cy: 0.27, cz: 0.03, rx: 0.055, ry: 0.072, rz: 0.07, mirrorX: true, minNz: -0.15 },

  // Biceps (front of upper arm in A-pose)
  { muscle: 'biceps', cx: 0.315, cy: 0.325, cz: -0.045, rx: 0.095, ry: 0.092, rz: 0.095, mirrorX: true, minNz: 0.02 },

  // Triceps (back of upper arm in A-pose)
  { muscle: 'triceps', cx: 0.315, cy: 0.325, cz: -0.10, rx: 0.10, ry: 0.095, rz: 0.10, mirrorX: true, maxNz: 0.02 },

  // Forearms (lower arm in A-pose)
  { muscle: 'forearm', cx: 0.445, cy: 0.125, cz: -0.055, rx: 0.10, ry: 0.12, rz: 0.10, mirrorX: true },

  // Abs
  { muscle: 'abs', cx: 0, cy: 0.18, cz: 0.065, rx: 0.082, ry: 0.155, rz: 0.095, minNz: 0.18 },

  // Obliques
  { muscle: 'obliques', cx: 0.12, cy: 0.16, cz: 0.025, rx: 0.06, ry: 0.13, rz: 0.085, mirrorX: true, minNz: -0.2 },

  // Lower Back
  { muscle: 'lower-back', cx: 0, cy: 0.15, cz: -0.065, rx: 0.125, ry: 0.12, rz: 0.095, maxNz: -0.12 },

  // Hip Flexors
  { muscle: 'hip-flexors', cx: 0.105, cy: -0.01, cz: 0.06, rx: 0.07, ry: 0.06, rz: 0.075, mirrorX: true, minNz: 0.15 },

  // Glutes
  { muscle: 'gluteal', cx: 0.09, cy: -0.06, cz: -0.075, rx: 0.11, ry: 0.115, rz: 0.11, mirrorX: true, maxNz: -0.08 },

  // Adductors (inner thigh)
  { muscle: 'adductors', cx: 0.048, cy: -0.22, cz: 0.0, rx: 0.05, ry: 0.15, rz: 0.09, mirrorX: true },

  // Quads (front thigh)
  { muscle: 'quadriceps', cx: 0.118, cy: -0.26, cz: 0.035, rx: 0.092, ry: 0.185, rz: 0.10, mirrorX: true, minNz: -0.05 },

  // Hamstrings (back thigh)
  { muscle: 'hamstring', cx: 0.118, cy: -0.27, cz: -0.045, rx: 0.092, ry: 0.175, rz: 0.10, mirrorX: true, maxNz: -0.05 },

  // Shins (front lower leg)
  { muscle: 'tibialis', cx: 0.145, cy: -0.64, cz: -0.01, rx: 0.07, ry: 0.17, rz: 0.075, mirrorX: true, minNz: 0.05 },

  // Calves (back lower leg)
  { muscle: 'calves', cx: 0.145, cy: -0.63, cz: -0.075, rx: 0.082, ry: 0.17, rz: 0.09, mirrorX: true, maxNz: 0.05 },
];

function evaluateZoneDistanceSq(
  zone: MuscleZoneBox,
  x: number,
  y: number,
  z: number,
  nz: number,
): number {
  if (zone.minNz !== undefined && nz < zone.minNz) return Infinity;
  if (zone.maxNz !== undefined && nz > zone.maxNz) return Infinity;

  const px = zone.mirrorX ? Math.abs(x) : x;
  const dx = (px - zone.cx) / zone.rx;
  const dy = (y - zone.cy) / zone.ry;
  const dz = (z - zone.cz) / zone.rz;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Classifies a point on the normalized 3D body surface into its strongest matching muscle zone.
 */
export function classifyMuscleAtPoint(
  x: number,
  y: number,
  z: number,
  nz: number,
): { muscle: BodyMapMuscle; strength: number } | null {
  let bestMuscle: BodyMapMuscle | null = null;
  let bestDistSq = 1.08;

  for (const zone of BODY_MAP_3D_ZONES) {
    const distSq = evaluateZoneDistanceSq(zone, x, y, z, nz);
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestMuscle = zone.muscle;
    }
  }

  if (!bestMuscle) return null;

  // Smoothstep falloff so the core of each muscle region stays vivid and edges blend naturally
  const t = Math.max(0, Math.min(1, 1 - bestDistSq / 1.08));
  const strength = t * t * (3 - 2 * t);
  return { muscle: bestMuscle, strength };
}

export type MusclePaletteRgb = {
  1: [number, number, number];
  2: [number, number, number];
  3: [number, number, number];
  4: [number, number, number];
  selected: [number, number, number];
};

export type AnatomyMuscleMeta = {
  hex: string;
  rgb: [number, number, number];
  face: 'front' | 'back';
  region: 'upper' | 'core' | 'arms' | 'lower';
};

export const MUSCLE_ANATOMY_PALETTE: Record<BodyMapMuscle, AnatomyMuscleMeta> = {
  trapezius: { hex: '#EC4899', rgb: [0.925, 0.282, 0.6], face: 'back', region: 'upper' },
  deltoids: { hex: '#F97316', rgb: [0.976, 0.451, 0.086], face: 'front', region: 'upper' },
  chest: { hex: '#EF4444', rgb: [0.937, 0.267, 0.267], face: 'front', region: 'upper' },
  'upper-back': { hex: '#6366F1', rgb: [0.388, 0.4, 0.945], face: 'back', region: 'upper' },
  serratus: { hex: '#14B8A6', rgb: [0.078, 0.722, 0.651], face: 'front', region: 'core' },
  biceps: { hex: '#0EA5E9', rgb: [0.055, 0.647, 0.914], face: 'front', region: 'arms' },
  triceps: { hex: '#A855F7', rgb: [0.659, 0.333, 0.969], face: 'back', region: 'arms' },
  forearm: { hex: '#06B6D4', rgb: [0.024, 0.714, 0.831], face: 'front', region: 'arms' },
  abs: { hex: '#BBFF5C', rgb: [0.733, 1.0, 0.361], face: 'front', region: 'core' },
  obliques: { hex: '#EAB308', rgb: [0.918, 0.702, 0.031], face: 'front', region: 'core' },
  'lower-back': { hex: '#F43F5E', rgb: [0.957, 0.247, 0.369], face: 'back', region: 'core' },
  gluteal: { hex: '#FB7185', rgb: [0.984, 0.443, 0.522], face: 'back', region: 'lower' },
  quadriceps: { hex: '#22C55E', rgb: [0.133, 0.773, 0.369], face: 'front', region: 'lower' },
  hamstring: { hex: '#3B82F6', rgb: [0.231, 0.51, 0.965], face: 'back', region: 'lower' },
  adductors: { hex: '#8B5CF6', rgb: [0.545, 0.361, 0.965], face: 'front', region: 'lower' },
  'hip-flexors': { hex: '#F59E0B', rgb: [0.961, 0.62, 0.043], face: 'front', region: 'lower' },
  calves: { hex: '#10B981', rgb: [0.063, 0.725, 0.506], face: 'back', region: 'lower' },
  tibialis: { hex: '#38BDF8', rgb: [0.22, 0.741, 0.973], face: 'front', region: 'lower' },
};

/**
 * Writes per-vertex RGBA colors in anatomy explorer mode where each muscle has its own signature color.
 */
export function fillAnatomyOverlayVertexColors(
  positions: Float32Array,
  normals: Float32Array | null,
  outColors: Float32Array,
  outGlowColors: Float32Array | null,
  vertexMuscles: Array<{ muscle: BodyMapMuscle; strength: number } | null>,
  selected: BodyMapMuscle | null,
  isolateSelected = false,
) {
  const count = positions.length / 3;

  for (let i = 0; i < count; i++) {
    const match = vertexMuscles[i];
    const outIdx = i * 4;

    if (!match) {
      outColors[outIdx] = 0;
      outColors[outIdx + 1] = 0;
      outColors[outIdx + 2] = 0;
      outColors[outIdx + 3] = 0;
      if (outGlowColors) {
        outGlowColors[outIdx] = 0;
        outGlowColors[outIdx + 1] = 0;
        outGlowColors[outIdx + 2] = 0;
        outGlowColors[outIdx + 3] = 0;
      }
      continue;
    }

    const meta = MUSCLE_ANATOMY_PALETTE[match.muscle];
    const isSelected = selected === match.muscle;
    const hasSelection = selected !== null;
    const rgb = meta.rgb;

    const baseAlpha = !hasSelection
      ? 0.68
      : isSelected
        ? 0.95
        : isolateSelected
          ? 0.08
          : 0.28;

    const softFalloff = Math.pow(match.strength, 0.45);
    const nzBoost = normals ? 0.92 + 0.08 * Math.abs(normals[i * 3 + 2]) : 1;

    outColors[outIdx] = isSelected ? Math.min(1, rgb[0] * 1.18 + 0.14) : rgb[0];
    outColors[outIdx + 1] = isSelected ? Math.min(1, rgb[1] * 1.18 + 0.14) : rgb[1];
    outColors[outIdx + 2] = isSelected ? Math.min(1, rgb[2] * 1.18 + 0.14) : rgb[2];
    outColors[outIdx + 3] = Math.min(0.96, baseAlpha * softFalloff * nzBoost);

    if (outGlowColors) {
      if (isSelected) {
        outGlowColors[outIdx] = rgb[0];
        outGlowColors[outIdx + 1] = rgb[1];
        outGlowColors[outIdx + 2] = rgb[2];
        outGlowColors[outIdx + 3] = 0.85 * softFalloff;
      } else {
        outGlowColors[outIdx] = 0;
        outGlowColors[outIdx + 1] = 0;
        outGlowColors[outIdx + 2] = 0;
        outGlowColors[outIdx + 3] = 0;
      }
    }
  }
}

/**
 * Writes per-vertex RGBA colors for both the lit muscle overlay and the pulsing damage/selection glow.
 */
export function fillMuscleOverlayVertexColors(
  positions: Float32Array,
  normals: Float32Array | null,
  outColors: Float32Array,
  outGlowColors: Float32Array | null,
  vertexMuscles: Array<{ muscle: BodyMapMuscle; strength: number } | null>,
  levels: BodyMapLevels,
  selected: BodyMapMuscle | null,
  palette: MusclePaletteRgb,
  damagedLevels: Set<number>,
) {
  const count = positions.length / 3;

  for (let i = 0; i < count; i++) {
    const match = vertexMuscles[i];
    const outIdx = i * 4;

    if (!match) {
      outColors[outIdx] = 0;
      outColors[outIdx + 1] = 0;
      outColors[outIdx + 2] = 0;
      outColors[outIdx + 3] = 0;
      if (outGlowColors) {
        outGlowColors[outIdx] = 0;
        outGlowColors[outIdx + 1] = 0;
        outGlowColors[outIdx + 2] = 0;
        outGlowColors[outIdx + 3] = 0;
      }
      continue;
    }

    const levelNum = Math.max(0, Math.min(4, Number(levels[match.muscle] || 0)));
    const isSelected = selected === match.muscle;
    const isDamaged = levelNum > 0 && damagedLevels.has(levelNum);

    if (levelNum === 0 && !isSelected) {
      outColors[outIdx] = 0;
      outColors[outIdx + 1] = 0;
      outColors[outIdx + 2] = 0;
      outColors[outIdx + 3] = 0;
      if (outGlowColors) {
        outGlowColors[outIdx] = 0;
        outGlowColors[outIdx + 1] = 0;
        outGlowColors[outIdx + 2] = 0;
        outGlowColors[outIdx + 3] = 0;
      }
      continue;
    }

    const rgb = levelNum >= 1 ? palette[levelNum as 1 | 2 | 3 | 4] : palette.selected;
    const baseAlpha = isSelected ? 0.92 : isDamaged ? 0.88 : 0.78;
    const softFalloff = Math.pow(match.strength, 0.45);
    const nzBoost = normals ? 0.92 + 0.08 * Math.abs(normals[i * 3 + 2]) : 1;

    outColors[outIdx] = isSelected && levelNum > 0 ? Math.min(1, rgb[0] * 1.18 + 0.14) : rgb[0];
    outColors[outIdx + 1] = isSelected && levelNum > 0 ? Math.min(1, rgb[1] * 1.18 + 0.14) : rgb[1];
    outColors[outIdx + 2] = isSelected && levelNum > 0 ? Math.min(1, rgb[2] * 1.18 + 0.14) : rgb[2];
    outColors[outIdx + 3] = Math.min(0.95, baseAlpha * softFalloff * nzBoost);

    if (outGlowColors) {
      if (isDamaged || isSelected) {
        outGlowColors[outIdx] = rgb[0];
        outGlowColors[outIdx + 1] = rgb[1];
        outGlowColors[outIdx + 2] = rgb[2];
        outGlowColors[outIdx + 3] = (isSelected ? 0.85 : 0.7) * softFalloff;
      } else {
        outGlowColors[outIdx] = 0;
        outGlowColors[outIdx + 1] = 0;
        outGlowColors[outIdx + 2] = 0;
        outGlowColors[outIdx + 3] = 0;
      }
    }
  }
}
