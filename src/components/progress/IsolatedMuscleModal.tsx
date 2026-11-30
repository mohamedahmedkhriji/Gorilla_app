import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, X } from 'lucide-react';
import {
  BODY_MAP_MUSCLE_NAME,
  recoveryMuscleToBodyMapSlugs,
  type BodyMapMuscle,
} from '../../lib/muscle-map';
import { MUSCLE_ANATOMY_SPECS } from '../../lib/muscle-anatomy-catalog';
import {
  type AppLanguage,
  getActiveLanguage,
  pickLanguage,
} from '../../services/language';

const IsolatedMuscle3D = lazy(() => import('./IsolatedMuscle3D'));

export const ANATOMY_MUSCLE_NAMES: Record<AppLanguage, Record<BodyMapMuscle, string>> = {
  en: BODY_MAP_MUSCLE_NAME,
  ar: {
    trapezius: 'الترابيس',
    deltoids: 'الأكتاف',
    chest: 'الصدر',
    'upper-back': 'أعلى الظهر واللاتس',
    serratus: 'العضلة المنشارية',
    biceps: 'البايسبس',
    triceps: 'الترايسبس',
    forearm: 'الساعد',
    abs: 'عضلات البطن',
    obliques: 'الخواصر',
    'lower-back': 'أسفل الظهر',
    gluteal: 'الألوية والمؤخرة',
    quadriceps: 'الفخذ الأمامي',
    hamstring: 'الفخذ الخلفي',
    adductors: 'المقربات',
    'hip-flexors': 'مثنيات الورك',
    calves: 'السمانة',
    tibialis: 'القصبة الأمامية',
  },
  it: {
    trapezius: 'Trapezio',
    deltoids: 'Deltoidi',
    chest: 'Petto',
    'upper-back': 'Dorso superiore',
    serratus: 'Dentato anteriore',
    biceps: 'Bicipiti',
    triceps: 'Tricipiti',
    forearm: 'Avambracci',
    abs: 'Addominali',
    obliques: 'Obliqui',
    'lower-back': 'Lombari',
    gluteal: 'Glutei',
    quadriceps: 'Quadricipiti',
    hamstring: 'Femorali',
    adductors: 'Adduttori',
    'hip-flexors': 'Flessori anca',
    calves: 'Polpacci',
    tibialis: 'Tibiale',
  },
  fr: {
    trapezius: 'Trapezes',
    deltoids: 'Epaules',
    chest: 'Pectoraux',
    'upper-back': 'Haut du dos',
    serratus: 'Dentele anterieur',
    biceps: 'Biceps',
    triceps: 'Triceps',
    forearm: 'Avant-bras',
    abs: 'Abdominaux',
    obliques: 'Obliques',
    'lower-back': 'Lombaires',
    gluteal: 'Fessiers',
    quadriceps: 'Quadriceps',
    hamstring: 'Ischio-jambiers',
    adductors: 'Adducteurs',
    'hip-flexors': 'Flechisseurs hanche',
    calves: 'Mollets',
    tibialis: 'Tibial anterieur',
  },
  de: {
    trapezius: 'Trapezmuskel',
    deltoids: 'Schultern',
    chest: 'Brust',
    'upper-back': 'Oberer Ruecken',
    serratus: 'Saegezahnmuskel',
    biceps: 'Bizeps',
    triceps: 'Trizeps',
    forearm: 'Unterarme',
    abs: 'Bauchmuskeln',
    obliques: 'Schraege Bauchmuskeln',
    'lower-back': 'Unterer Ruecken',
    gluteal: 'Gesaess',
    quadriceps: 'Quadrizeps',
    hamstring: 'Beinbeuger',
    adductors: 'Adduktoren',
    'hip-flexors': 'Hueftbeuger',
    calves: 'Waden',
    tibialis: 'Schienbeinmuskel',
  },
};

export interface AnatomyTargetResolution {
  muscle: BodyMapMuscle;
  subPartId: string | null;
  relatedMuscles: BodyMapMuscle[];
}

const COMPOUND_MUSCLE_GROUPS: Record<string, BodyMapMuscle[]> = {
  arms: ['biceps', 'triceps', 'forearm'],
  back: ['upper-back', 'lower-back', 'trapezius'],
  legs: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors'],
  core: ['abs', 'obliques', 'lower-back'],
  shoulders: ['deltoids'],
  shoulder: ['deltoids'],
  chest: ['chest'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearm: ['forearm'],
  forearms: ['forearm'],
  abs: ['abs', 'obliques'],
  obliques: ['obliques', 'abs'],
  glutes: ['gluteal'],
  gluteal: ['gluteal'],
  quads: ['quadriceps'],
  quadriceps: ['quadriceps'],
  hamstrings: ['hamstring'],
  hamstring: ['hamstring'],
  calves: ['calves', 'tibialis'],
  adductors: ['adductors'],
  'hip-flexors': ['hip-flexors'],
  'hip flexors': ['hip-flexors'],
  traps: ['trapezius'],
  trapezius: ['trapezius'],
  lats: ['upper-back', 'teres_major' as unknown as BodyMapMuscle].filter(
    (m): m is BodyMapMuscle => m in MUSCLE_ANATOMY_SPECS,
  ),
  serratus: ['serratus'],
  tibialis: ['tibialis'],
  'upper-back': ['upper-back', 'trapezius'],
  'upper back': ['upper-back', 'trapezius'],
  'lower-back': ['lower-back'],
  'lower back': ['lower-back'],
  general: ['chest', 'upper-back', 'quadriceps', 'deltoids'],
};

const SUB_PART_ALIAS_MAP: Array<{ match: string; muscle: BodyMapMuscle; subPartId: string }> = [
  { match: 'upper chest', muscle: 'chest', subPartId: 'pec_clavicular' },
  { match: 'clavicular', muscle: 'chest', subPartId: 'pec_clavicular' },
  { match: 'mid chest', muscle: 'chest', subPartId: 'pec_sternal' },
  { match: 'middle chest', muscle: 'chest', subPartId: 'pec_sternal' },
  { match: 'sternal', muscle: 'chest', subPartId: 'pec_sternal' },
  { match: 'lower chest', muscle: 'chest', subPartId: 'pec_abdominal' },
  { match: 'front shoulder', muscle: 'deltoids', subPartId: 'delt_anterior' },
  { match: 'front delt', muscle: 'deltoids', subPartId: 'delt_anterior' },
  { match: 'anterior delt', muscle: 'deltoids', subPartId: 'delt_anterior' },
  { match: 'side shoulder', muscle: 'deltoids', subPartId: 'delt_lateral' },
  { match: 'lateral delt', muscle: 'deltoids', subPartId: 'delt_lateral' },
  { match: 'side delt', muscle: 'deltoids', subPartId: 'delt_lateral' },
  { match: 'rear shoulder', muscle: 'deltoids', subPartId: 'delt_posterior' },
  { match: 'posterior delt', muscle: 'deltoids', subPartId: 'delt_posterior' },
  { match: 'rear delt', muscle: 'deltoids', subPartId: 'delt_posterior' },
  { match: 'brachialis', muscle: 'biceps', subPartId: 'brachialis' },
  { match: 'coracobrachialis', muscle: 'biceps', subPartId: 'coracobrachialis' },
  { match: 'long head', muscle: 'biceps', subPartId: 'biceps_long_head' },
  { match: 'short head', muscle: 'biceps', subPartId: 'biceps_short_head' },
  { match: 'latissimus', muscle: 'upper-back', subPartId: 'latissimus_dorsi' },
  { match: 'lats', muscle: 'upper-back', subPartId: 'latissimus_dorsi' },
  { match: 'rhomboid', muscle: 'upper-back', subPartId: 'rhomboids' },
  { match: 'teres major', muscle: 'upper-back', subPartId: 'teres_major' },
  { match: 'infraspinatus', muscle: 'upper-back', subPartId: 'infraspinatus' },
  { match: 'upper trap', muscle: 'trapezius', subPartId: 'traps_upper' },
  { match: 'mid trap', muscle: 'trapezius', subPartId: 'traps_mid' },
  { match: 'lower trap', muscle: 'trapezius', subPartId: 'traps_lower' },
  { match: 'soleus', muscle: 'calves', subPartId: 'soleus' },
  { match: 'gastrocnemius', muscle: 'calves', subPartId: 'gastroc_medial' },
  { match: 'achilles', muscle: 'calves', subPartId: 'achilles_tendon' },
];

export function resolveMuscleAnatomyTarget(name?: string | null): AnatomyTargetResolution | null {
  const raw = String(name || '').trim();
  if (!raw) return null;

  const lower = raw.toLowerCase().replace(/[_]+/g, ' ').trim();
  const slugKey = lower.replace(/\s+/g, '-') as BodyMapMuscle;

  if (slugKey in MUSCLE_ANATOMY_SPECS) {
    return {
      muscle: slugKey,
      subPartId: null,
      relatedMuscles: COMPOUND_MUSCLE_GROUPS[slugKey] || [slugKey],
    };
  }

  for (const alias of SUB_PART_ALIAS_MAP) {
    if (lower.includes(alias.match)) {
      return {
        muscle: alias.muscle,
        subPartId: alias.subPartId,
        relatedMuscles: COMPOUND_MUSCLE_GROUPS[alias.muscle] || [alias.muscle],
      };
    }
  }

  const groupMatches = COMPOUND_MUSCLE_GROUPS[lower] || COMPOUND_MUSCLE_GROUPS[slugKey];
  if (groupMatches && groupMatches.length > 0) {
    return {
      muscle: groupMatches[0],
      subPartId: null,
      relatedMuscles: groupMatches,
    };
  }

  const mapped = recoveryMuscleToBodyMapSlugs(raw);
  if (mapped.length > 0 && mapped[0] in MUSCLE_ANATOMY_SPECS) {
    return {
      muscle: mapped[0],
      subPartId: null,
      relatedMuscles: mapped,
    };
  }

  // Fuzzy match against English sub-part titles
  for (const [mSlug, spec] of Object.entries(MUSCLE_ANATOMY_SPECS) as Array<[BodyMapMuscle, (typeof MUSCLE_ANATOMY_SPECS)[BodyMapMuscle]]>) {
    for (const part of spec.subParts) {
      if (part.name.en.toLowerCase().includes(lower)) {
        return {
          muscle: mSlug,
          subPartId: part.id,
          relatedMuscles: [mSlug],
        };
      }
    }
  }

  return null;
}

export function getAnatomyCopy(language: AppLanguage) {
  return pickLanguage(language, {
    en: {
      modalTag: 'Isolated 3D Anatomy',
      front: 'Front',
      backFace: 'Back',
      hintLabel: 'Drag 360° · Tap part',
      partsHeading: 'Detailed Muscle Items & Sub-Parts',
      allSubParts: 'All heads',
      originLabel: 'Origin',
      insertionLabel: 'Insertion',
      actionLabel: 'Action',
      closeLabel: 'Close',
      anatomyBtn: '3D Anatomy',
      tapInspectHint: 'Tap a head below or on the 3D bone assembly to highlight it.',
    },
    ar: {
      modalTag: 'تشريح ثلاثي الأبعاد منفصل',
      front: 'أمام',
      backFace: 'خلف',
      hintLabel: 'اسحب 360° · اضغط على الجزء',
      partsHeading: 'تفاصيل أجزاء ورؤوس العضلة',
      allSubParts: 'كل الأجزاء',
      originLabel: 'المنشأ',
      insertionLabel: 'المرتكز',
      actionLabel: 'الوظيفة',
      closeLabel: 'إغلاق',
      anatomyBtn: 'تشريح 3D',
      tapInspectHint: 'اضغط على أي جزء أدناه أو على المجسم لتحديد الرأس العضلي.',
    },
    it: {
      modalTag: 'Anatomia 3D Isolata',
      front: 'Fronte',
      backFace: 'Retro',
      hintLabel: 'Ruota 360° · Tocca capo',
      partsHeading: 'Dettagli e Capi Muscolari',
      allSubParts: 'Tutti i capi',
      originLabel: 'Origine',
      insertionLabel: 'Inserzione',
      actionLabel: 'Azione',
      closeLabel: 'Chiudi',
      anatomyBtn: 'Anatomia 3D',
      tapInspectHint: 'Tocca un capo qui sotto o sul modello 3D per evidenziarlo.',
    },
    fr: {
      modalTag: 'Anatomie 3D Isolee',
      front: 'Avant',
      backFace: 'Arriere',
      hintLabel: 'Pivoter 360° · Toucher',
      partsHeading: 'Details & Faisceaux Musculaires',
      allSubParts: 'Tous faisceaux',
      originLabel: 'Origine',
      insertionLabel: 'Insertion',
      actionLabel: 'Action',
      closeLabel: 'Fermer',
      anatomyBtn: 'Anatomie 3D',
      tapInspectHint: 'Touche un faisceau ci-dessous ou sur le modele 3D pour le mettre en avant.',
    },
    de: {
      modalTag: 'Isolierte 3D-Anatomie',
      front: 'Vorne',
      backFace: 'Hinten',
      hintLabel: '360° drehen · Tippen',
      partsHeading: 'Muskelkoepfe & Details',
      allSubParts: 'Alle Koepfe',
      originLabel: 'Ursprung',
      insertionLabel: 'Ansatz',
      actionLabel: 'Funktion',
      closeLabel: 'Schliessen',
      anatomyBtn: '3D-Anatomie',
      tapInspectHint: 'Tippe unten oder direkt auf das 3D-Modell, um einen Muskelkopf hervorzuheben.',
    },
  });
}

interface MuscleSubPartDetailsProps {
  muscle: BodyMapMuscle;
  selectedSubPartId: string | null;
  onSelectSubPart: (id: string | null) => void;
  language: AppLanguage;
  isGirlsTheme?: boolean;
}

export function MuscleSubPartDetails({
  muscle,
  selectedSubPartId,
  onSelectSubPart,
  language,
  isGirlsTheme = false,
}: MuscleSubPartDetailsProps) {
  const spec = MUSCLE_ANATOMY_SPECS[muscle];
  const copy = getAnatomyCopy(language);
  const isArabic = language === 'ar';

  if (!spec) return null;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-tertiary'}`}>
          {copy.partsHeading} ({spec.subParts.length})
        </div>
        {selectedSubPartId && (
          <button
            type="button"
            onClick={() => onSelectSubPart(null)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              isGirlsTheme
                ? 'border-[#E2B4BD]/55 bg-white text-[#4A4A4A] hover:bg-[#FFF5F5]'
                : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
            }`}
          >
            {copy.allSubParts}
          </button>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {spec.subParts.map((part) => {
          const isActive = selectedSubPartId === part.id;
          return (
            <button
              key={part.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectSubPart(isActive ? null : part.id)}
              style={isActive ? { borderColor: part.hex, boxShadow: `0 0 0 1px ${part.hex}55` } : undefined}
              className={`flex flex-col gap-2 rounded-2xl border p-3 transition-all ${
                isActive
                  ? isGirlsTheme
                    ? 'bg-white text-[#4A4A4A]'
                    : 'bg-white/[0.1] text-white'
                  : isGirlsTheme
                    ? 'border-[#E2B4BD]/40 bg-white/70 text-[#4A4A4A] hover:bg-white'
                    : 'border-white/10 bg-[#0B121B]/75 text-text-secondary hover:border-white/25 hover:bg-white/[0.06]'
              } ${isArabic ? 'text-right' : 'text-left'}`}
            >
              <div className={`flex items-center gap-2 ${isArabic ? 'flex-row-reverse' : ''}`}>
                <span
                  className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/30"
                  style={{ backgroundColor: part.hex }}
                  aria-hidden="true"
                />
                <span className={`text-xs font-bold leading-snug ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>
                  {part.name[language] || part.name.en}
                </span>
              </div>
              <div className="space-y-1 text-[11px] leading-relaxed">
                <div>
                  <span className={`font-semibold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white/85'}`}>{copy.originLabel}: </span>
                  <span>{part.origin[language] || part.origin.en}</span>
                </div>
                <div>
                  <span className={`font-semibold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white/85'}`}>{copy.insertionLabel}: </span>
                  <span>{part.insertion[language] || part.insertion.en}</span>
                </div>
                <div>
                  <span className={`font-semibold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white/85'}`}>{copy.actionLabel}: </span>
                  <span>{part.action[language] || part.action.en}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface IsolatedMuscleModalProps {
  isOpen: boolean;
  targetName: string | null;
  onClose: () => void;
  language?: AppLanguage;
  isGirlsTheme?: boolean;
}

export function IsolatedMuscleModal({
  isOpen,
  targetName,
  onClose,
  language: languageProp,
  isGirlsTheme = false,
}: IsolatedMuscleModalProps) {
  const resolved = useMemo(() => resolveMuscleAnatomyTarget(targetName), [targetName]);
  const [activeMuscle, setActiveMuscle] = useState<BodyMapMuscle>('chest');
  const [selectedSubPartId, setSelectedSubPartId] = useState<string | null>(null);
  const [liveLanguage, setLiveLanguage] = useState<AppLanguage>(
    () => languageProp || getActiveLanguage(),
  );

  useEffect(() => {
    if (languageProp) {
      setLiveLanguage(languageProp);
      return;
    }
    const sync = () => setLiveLanguage(getActiveLanguage());
    window.addEventListener('app-language-changed', sync);
    return () => window.removeEventListener('app-language-changed', sync);
  }, [languageProp]);

  useEffect(() => {
    if (!isOpen || !resolved) return;
    setActiveMuscle(resolved.muscle);
    setSelectedSubPartId(resolved.subPartId);
  }, [isOpen, resolved]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !resolved || typeof document === 'undefined') {
    return null;
  }

  const language = languageProp || liveLanguage;
  const isArabic = language === 'ar';
  const copy = getAnatomyCopy(language);
  const names = ANATOMY_MUSCLE_NAMES[language] || ANATOMY_MUSCLE_NAMES.en;
  const spec = MUSCLE_ANATOMY_SPECS[activeMuscle];

  const subPartLabels = Object.fromEntries(
    spec.subParts.map((part) => [part.id, part.name[language] || part.name.en]),
  );

  const shellClass = isGirlsTheme
    ? 'border-[#E2B4BD]/65 bg-[#FFF6F7] text-[#4A4A4A] shadow-[0_24px_72px_rgba(226,180,189,0.28)]'
    : 'border-white/15 bg-[#0D1420] text-white shadow-[0_24px_72px_rgba(0,0,0,0.65)]';

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/75 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={names[activeMuscle]}
    >
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        onClick={(event) => event.stopPropagation()}
        className={`relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.5rem] border ${shellClass}`}
      >
        <div className={`flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5 ${
          isGirlsTheme ? 'border-[#E2B4BD]/45 bg-white/70' : 'border-white/10 bg-[#0B121B]'
        }`}>
          <div className="min-w-0">
            <div className={`flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] ${
              isGirlsTheme ? 'text-[#A87884]' : 'text-accent'
            }`}>
              <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.modalTag}</span>
            </div>
            <h3 className="mt-0.5 truncate text-base font-bold sm:text-lg">
              {names[activeMuscle]}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
              isGirlsTheme
                ? 'border-[#E2B4BD]/50 bg-white text-[#795E67] hover:bg-[#FFF0F3]'
                : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {resolved.relatedMuscles.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {resolved.relatedMuscles.map((rel) => {
                const isSelected = rel === activeMuscle;
                return (
                  <button
                    key={rel}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setActiveMuscle(rel);
                      setSelectedSubPartId(null);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      isSelected
                        ? isGirlsTheme
                          ? 'border-[#F9B2D7] bg-[#F9B2D7]/30 text-[#4A4A4A]'
                          : 'border-accent/50 bg-accent text-black'
                        : isGirlsTheme
                          ? 'border-[#E2B4BD]/45 bg-white text-[#795E67] hover:bg-white/90'
                          : 'border-white/10 bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {names[rel]}
                  </button>
                );
              })}
            </div>
          )}

          <Suspense
            fallback={
              <div
                className={`flex w-full items-center justify-center rounded-2xl border text-xs ${
                  isGirlsTheme
                    ? 'border-[#E2B4BD]/45 bg-white/70 text-[#795E67]'
                    : 'border-white/10 bg-white/5 text-text-secondary'
                }`}
                style={{ height: 'clamp(20rem, 48vh, 28rem)' }}
              >
                Loading 3D Anatomy...
              </div>
            }
          >
            <IsolatedMuscle3D
              muscle={activeMuscle}
              muscleTitle={names[activeMuscle]}
              selectedSubPartId={selectedSubPartId}
              onSelectSubPart={(id) =>
                setSelectedSubPartId((prev) => (prev === id ? null : id))
              }
              subPartLabels={subPartLabels}
              frontLabel={copy.front}
              backLabel={copy.backFace}
              hintLabel={copy.hintLabel}
            />
          </Suspense>

          <p className={`text-[11px] ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>
            {copy.tapInspectHint}
          </p>

          <MuscleSubPartDetails
            muscle={activeMuscle}
            selectedSubPartId={selectedSubPartId}
            onSelectSubPart={setSelectedSubPartId}
            language={language}
            isGirlsTheme={isGirlsTheme}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
