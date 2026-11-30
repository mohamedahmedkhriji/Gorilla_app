import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { MuscleSvgBadge } from '../workout/MuscleSvgBadge';
import {
  BODY_MAP_MUSCLE_NAME,
  BODY_MAP_MUSCLES,
  type BodyMapMuscle,
} from '../../lib/muscle-map';
import { MUSCLE_ANATOMY_PALETTE } from '../../lib/body-map-3d-zones';
import { MUSCLE_ANATOMY_SPECS } from '../../lib/muscle-anatomy-catalog';
import { resolvePreferredBodyMapBody, type BodyMapBody } from '../../lib/body-map-body';
import { getStoredAppUser } from '../../shared/authStorage';
import { AppLanguage, getActiveLanguage, getStoredLanguage, pickLanguage } from '../../services/language';

const IsolatedMuscle3D = lazy(() => import('./IsolatedMuscle3D'));

interface MuscularAnatomyScreenProps {
  onBack: () => void;
}

const MUSCLE_TRANSLATIONS: Record<AppLanguage, Record<BodyMapMuscle, string>> = {
  en: { ...BODY_MAP_MUSCLE_NAME },
  ar: {
    trapezius: 'الترابيس',
    deltoids: 'الأكتاف',
    chest: 'الصدر',
    'upper-back': 'أعلى الظهر',
    serratus: 'العضلة المنشارية',
    biceps: 'البايسبس',
    triceps: 'الترايسبس',
    forearm: 'الساعد',
    abs: 'البطن',
    obliques: 'الجانبية',
    'lower-back': 'أسفل الظهر',
    gluteal: 'الأرداف',
    quadriceps: 'الرباعية',
    hamstring: 'الخلفية',
    adductors: 'المقربات',
    'hip-flexors': 'ثنيات الورك',
    calves: 'السمانة',
    tibialis: 'الساق الأمامية',
  },
  it: {
    trapezius: 'Trapezio',
    deltoids: 'Spalle',
    chest: 'Petto',
    'upper-back': 'Dorso alto',
    serratus: 'Dentato',
    biceps: 'Bicipiti',
    triceps: 'Tricipiti',
    forearm: 'Avambracci',
    abs: 'Addome',
    obliques: 'Obliqui',
    'lower-back': 'Zona lombare',
    gluteal: 'Glutei',
    quadriceps: 'Quadricipiti',
    hamstring: 'Femorali',
    adductors: 'Adduttori',
    'hip-flexors': 'Flessori dell anca',
    calves: 'Polpacci',
    tibialis: 'Tibiali',
  },
  fr: {
    trapezius: 'Trapezes',
    deltoids: 'Epaules',
    chest: 'Pectoraux',
    'upper-back': 'Haut du dos',
    serratus: 'Denteles',
    biceps: 'Biceps',
    triceps: 'Triceps',
    forearm: 'Avant-bras',
    abs: 'Abdos',
    obliques: 'Obliques',
    'lower-back': 'Bas du dos',
    gluteal: 'Fessiers',
    quadriceps: 'Quadriceps',
    hamstring: 'Ischio-jambiers',
    adductors: 'Adducteurs',
    'hip-flexors': 'Flechisseurs de hanche',
    calves: 'Mollets',
    tibialis: 'Tibiaux',
  },
  de: {
    trapezius: 'Trapezmuskel',
    deltoids: 'Schultern',
    chest: 'Brust',
    'upper-back': 'Oberer Ruecken',
    serratus: 'Serratus',
    biceps: 'Bizeps',
    triceps: 'Trizeps',
    forearm: 'Unterarme',
    abs: 'Bauch',
    obliques: 'Seitliche Bauchmuskeln',
    'lower-back': 'Unterer Ruecken',
    gluteal: 'Gesaess',
    quadriceps: 'Quadrizeps',
    hamstring: 'Beinbeuger',
    adductors: 'Adduktoren',
    'hip-flexors': 'Hueftbeuger',
    calves: 'Waden',
    tibialis: 'Schienbein',
  },
};

const readStoredStyleGender = () => {
  try {
    return String(localStorage.getItem('appStyleGender') || '').trim().toLowerCase();
  } catch {
    return '';
  }
};

const isGirlsStyleValue = (value: unknown) => {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'woman' || normalized === 'female' || normalized === 'f' || normalized === 'girl' || normalized === 'girls' || normalized === 'femme';
};

export function MuscularAnatomyScreen({ onBack }: MuscularAnatomyScreenProps) {
  const [language, setLanguage] = useState<AppLanguage>(() => getActiveLanguage());
  const [body, setBody] = useState<BodyMapBody>(() => resolvePreferredBodyMapBody(getStoredAppUser()?.gender));
  const [selectedMuscle, setSelectedMuscle] = useState<BodyMapMuscle>('biceps');
  const [selectedSubPartId, setSelectedSubPartId] = useState<string | null>(null);
  const [styleGender, setStyleGender] = useState(() => readStoredStyleGender());

  useEffect(() => {
    const syncLanguage = () => setLanguage(getActiveLanguage() || getStoredLanguage());
    const syncStyle = () => setStyleGender(readStoredStyleGender());

    window.addEventListener('app-language-changed', syncLanguage);
    window.addEventListener('storage', syncLanguage);
    window.addEventListener('storage', syncStyle);
    return () => {
      window.removeEventListener('app-language-changed', syncLanguage);
      window.removeEventListener('storage', syncLanguage);
      window.removeEventListener('storage', syncStyle);
    };
  }, []);

  const isArabic = language === 'ar';
  const isGirlsTheme = isGirlsStyleValue(styleGender);
  const localizedNames = MUSCLE_TRANSLATIONS[language] || MUSCLE_TRANSLATIONS.en;

  const copy = useMemo(
    () => pickLanguage(language, {
      en: {
        back: 'Back',
        title: 'Muscular anatomy',
        subtitle: 'Select any muscle SVG on the sidebar to inspect its separated 3D anatomy, bones, tendons, and sub-parts.',
        allMuscles: 'Full Body',
        isolatedTab: 'Isolated 3D',
        fullBodyTab: 'Full Body 3D',
        male: 'Male',
        female: 'Female',
        front: 'Front',
        backFace: 'Back',
        hintLabel: 'Drag 360° · Tap part',
        allOverviewTitle: 'Full Body Muscular Map',
        allOverviewDesc: 'Click any muscle on the 3D model or choose one from the SVG sidebar to separate it into its detailed 3D muscle heads.',
        partsHeading: 'Detailed Muscle Items & Sub-Parts',
        allSubParts: 'All heads',
        originLabel: 'Origin',
        insertionLabel: 'Insertion',
        actionLabel: 'Action',
        backToFullBody: 'Full body',
        regions: {
          upper: 'Upper Body',
          core: 'Core & Spine',
          arms: 'Arms',
          lower: 'Lower Body',
        },
      },
      ar: {
        back: 'رجوع',
        title: 'التشريح العضلي',
        subtitle: 'اختر أي صورة عضلة من القائمة الجانبية لعرضها منفصلة ثلاثياً مع العظام والأوتار وتفاصيل أجزائها.',
        allMuscles: 'كامل الجسم',
        isolatedTab: 'تشريح منفصل',
        fullBodyTab: 'كامل الجسم',
        male: 'ذكر',
        female: 'أنثى',
        front: 'أمام',
        backFace: 'خلف',
        hintLabel: 'اسحب 360° · اضغط على الجزء',
        allOverviewTitle: 'خريطة العضلات الكاملة',
        allOverviewDesc: 'اضغط على أي عضلة في المجسم أو من القائمة الجانبية لفصلها وعرض رؤوسها العضلية بالتفصيل.',
        partsHeading: 'تفاصيل أجزاء ورؤوس العضلة',
        allSubParts: 'كل الأجزاء',
        originLabel: 'المنشأ',
        insertionLabel: 'المرتكز',
        actionLabel: 'الوظيفة',
        backToFullBody: 'عرض الجسم كاملًا',
        regions: {
          upper: 'الجزء العلوي',
          core: 'الجذع والبطن',
          arms: 'الذراعان',
          lower: 'الجزء السفلي',
        },
      },
      it: {
        back: 'Indietro',
        title: 'Anatomia muscolare',
        subtitle: 'Seleziona un muscolo SVG nella barra laterale per vederlo isolato in 3D con ossa, tendini e capi.',
        allMuscles: 'Corpo intero',
        isolatedTab: '3D Isolato',
        fullBodyTab: 'Corpo Intero',
        male: 'Uomo',
        female: 'Donna',
        front: 'Fronte',
        backFace: 'Retro',
        hintLabel: 'Ruota 360° · Tocca capo',
        allOverviewTitle: 'Mappa Muscolare Completa',
        allOverviewDesc: 'Tocca un muscolo sul modello 3D o nella barra laterale SVG per separarlo e vederne ogni parte.',
        partsHeading: 'Dettagli e Capi Muscolari',
        allSubParts: 'Tutti i capi',
        originLabel: 'Origine',
        insertionLabel: 'Inserzione',
        actionLabel: 'Azione',
        backToFullBody: 'Corpo intero',
        regions: {
          upper: 'Parte superiore',
          core: 'Core e schiena',
          arms: 'Braccia',
          lower: 'Parte inferiore',
        },
      },
      fr: {
        back: 'Retour',
        title: 'Anatomie musculaire',
        subtitle: 'Choisis un muscle SVG dans la barre laterale pour l isoler en 3D avec ses os, tendons et faisceaux.',
        allMuscles: 'Corps entier',
        isolatedTab: '3D Isole',
        fullBodyTab: 'Corps Entier',
        male: 'Homme',
        female: 'Femme',
        front: 'Avant',
        backFace: 'Arriere',
        hintLabel: 'Pivoter 360° · Toucher',
        allOverviewTitle: 'Carte Musculaire Complete',
        allOverviewDesc: 'Clique sur un muscle sur le corps 3D ou dans la barre SVG pour l isoler et voir ses faisceaux.',
        partsHeading: 'Details & Faisceaux Musculaires',
        allSubParts: 'Tous faisceaux',
        originLabel: 'Origine',
        insertionLabel: 'Insertion',
        actionLabel: 'Action',
        backToFullBody: 'Corps entier',
        regions: {
          upper: 'Haut du corps',
          core: 'Sangle & dos',
          arms: 'Bras',
          lower: 'Bas du corps',
        },
      },
      de: {
        back: 'Zurueck',
        title: 'Muskelanatomie',
        subtitle: 'Waehle ein Muskel-SVG links aus, um ihn getrennt vom Koerper mit Knochen, Sehnen und Koepfen in 3D zu sehen.',
        allMuscles: 'Ganzkoerper',
        isolatedTab: 'Isoliertes 3D',
        fullBodyTab: 'Ganzkoerper',
        male: 'Mann',
        female: 'Frau',
        front: 'Vorne',
        backFace: 'Hinten',
        hintLabel: '360° drehen · Antippbar',
        allOverviewTitle: 'Vollstaendige Muskelkarte',
        allOverviewDesc: 'Tippe auf einen Muskel am 3D-Modell oder in der SVG-Leiste, um ihn getrennt mit allen Teilen zu sehen.',
        partsHeading: 'Detaillierte Muskelteile & Koepfe',
        allSubParts: 'Alle Teile',
        originLabel: 'Ursprung',
        insertionLabel: 'Ansatz',
        actionLabel: 'Funktion',
        backToFullBody: 'Ganzkoerper',
        regions: {
          upper: 'Oberkoerper',
          core: 'Rumpf',
          arms: 'Arme',
          lower: 'Unterkoerper',
        },
      },
    }),
    [language],
  );

  const handleSelectMuscle = (slug: BodyMapMuscle) => {
    setSelectedMuscle(slug);
    setSelectedSubPartId(null);
  };

  const selectedSpec = MUSCLE_ANATOMY_SPECS[selectedMuscle];
  const selectedMeta = MUSCLE_ANATOMY_PALETTE[selectedMuscle];

  const subPartLabels = useMemo(() => {
    if (!selectedSpec) return {};
    const out: Record<string, string> = {};
    for (const part of selectedSpec.subParts) {
      out[part.id] = part.name[language] || part.name.en;
    }
    return out;
  }, [selectedSpec, language]);

  const pageSurface = isGirlsTheme
    ? 'border-[#E2B4BD]/55 bg-white/80 text-[#4A4A4A] shadow-[0_16px_36px_rgba(226,180,189,0.16)]'
    : 'border-[#AFC0D5]/35 bg-[#101824] text-white shadow-[0_16px_36px_rgba(0,0,0,0.28)]';
  const sidebarBg = isGirlsTheme
    ? 'border-[#E2B4BD]/45 bg-[#FFF6F7]/85'
    : 'border-white/10 bg-[#0B121B]/90';

  return (
    <div dir={isArabic ? 'rtl' : 'ltr'} className="space-y-4 pb-24">
      <div className={`rounded-[1.35rem] border p-4 ${pageSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label={copy.back}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                isGirlsTheme
                  ? 'border-[#E2B4BD]/55 bg-white text-[#4A4A4A] hover:bg-[#FFF5F5]'
                  : 'border-white/10 bg-white/5 text-white hover:bg-white/10'
              }`}
            >
              <ArrowLeft className={`h-4 w-4 ${isArabic ? 'rotate-180' : ''}`} />
            </button>
            <div>
              <h1 className="text-base font-bold tracking-tight sm:text-lg">{copy.title}</h1>
              <p className={`text-xs ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>
                {copy.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className={`flex rounded-full p-1 ${isGirlsTheme ? 'bg-[#FFF5F5]' : 'bg-[#0B121B]/90'}`}>
              {(['male', 'female'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={body === item}
                  onClick={() => setBody(item)}
                  className={`min-h-7 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                    body === item
                      ? isGirlsTheme
                        ? 'bg-[#F9B2D7] text-[#4A4A4A]'
                        : 'bg-accent text-black'
                      : isGirlsTheme
                        ? 'text-[#795E67]'
                        : 'text-text-secondary'
                  }`}
                >
                  {item === 'male' ? copy.male : copy.female}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-3 sm:grid-cols-[164px_minmax(0,1fr)] md:grid-cols-[204px_minmax(0,1fr)]">
        <aside
          aria-label={copy.title}
          className={`flex max-h-[78vh] flex-col gap-2 overflow-y-auto rounded-[1.25rem] border p-2 ${sidebarBg}`}
        >
          {BODY_MAP_MUSCLES.map((slug) => {
            const meta = MUSCLE_ANATOMY_PALETTE[slug];
            const label = localizedNames[slug] || BODY_MAP_MUSCLE_NAME[slug];
            const isSelected = selectedMuscle === slug;

            return (
              <button
                key={slug}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectMuscle(slug)}
                style={isSelected ? { borderColor: meta.hex, boxShadow: `0 0 0 1px ${meta.hex}45` } : undefined}
                className={`group flex flex-col gap-1.5 rounded-2xl border p-1.5 text-left transition-all ${
                  isSelected
                    ? isGirlsTheme
                      ? 'bg-white text-[#4A4A4A]'
                      : 'bg-white/[0.09] text-white'
                    : isGirlsTheme
                      ? 'border-[#E2B4BD]/35 bg-white/70 text-[#4A4A4A] hover:bg-white'
                      : 'border-white/10 bg-white/[0.03] text-text-secondary hover:border-white/20 hover:bg-white/[0.07]'
                }`}
              >
                <div className={`overflow-hidden rounded-xl border ${isGirlsTheme ? 'border-[#E2B4BD]/35 bg-white/75' : 'border-white/10 bg-[#0A1019]'}`}>
                  <MuscleSvgBadge
                    variant="bare"
                    muscle={{ label, sourceName: slug }}
                    body={body}
                    highlightColor={meta.hex}
                    showLabel={false}
                    className="w-full"
                    figureClassName="h-[68px] sm:h-[84px]"
                    themeVariant={isGirlsTheme ? 'girls' : 'default'}
                  />
                </div>
                <div className="flex items-center justify-between gap-1.5 px-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/25"
                      style={{ backgroundColor: meta.hex }}
                      aria-hidden="true"
                    />
                    <span className={`truncate text-[11px] font-semibold leading-tight ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>
                      {label}
                    </span>
                  </div>
                  <span className="hidden shrink-0 rounded bg-white/8 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-text-tertiary sm:inline-block">
                    {meta.face === 'back' ? copy.backFace : copy.front}
                  </span>
                </div>
              </button>
            );
          })}
        </aside>

        <section className={`flex flex-col gap-3 rounded-[1.35rem] border p-3 sm:p-4 ${pageSurface}`}>
          <Suspense
            fallback={
              <div
                className="flex w-full items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-xs text-text-secondary"
                style={{ height: 'clamp(23rem, 54vh, 34rem)' }}
              >
                Loading 3D Anatomy...
              </div>
            }
          >
            <IsolatedMuscle3D
              muscle={selectedMuscle}
              muscleTitle={localizedNames[selectedMuscle]}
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

          <div className="space-y-3">
            <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
              isGirlsTheme
                ? 'border-[#E2B4BD]/45 bg-[#FFF6F7]'
                : 'border-white/10 bg-[#0B121B]/80'
            }`}>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white/30"
                  style={{ backgroundColor: selectedMeta.hex }}
                  aria-hidden="true"
                />
                <span className="text-sm font-bold">{localizedNames[selectedMuscle]}</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
                  {copy.regions[selectedMeta.region]}
                </span>
              </div>

              {selectedSubPartId && (
                <button
                  type="button"
                  onClick={() => setSelectedSubPartId(null)}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-white/10"
                >
                  {copy.allSubParts}
                </button>
              )}
            </div>

            <div>
              <div className={`mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-tertiary'}`}>
                {copy.partsHeading} ({selectedSpec.subParts.length})
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {selectedSpec.subParts.map((part) => {
                  const isActive = selectedSubPartId === part.id;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSelectedSubPartId((prev) => (prev === part.id ? null : part.id))}
                      style={isActive ? { borderColor: part.hex, boxShadow: `0 0 0 1px ${part.hex}55` } : undefined}
                      className={`flex flex-col gap-2 rounded-2xl border p-3 text-left transition-all ${
                        isActive
                          ? isGirlsTheme
                            ? 'bg-white text-[#4A4A4A]'
                            : 'bg-white/[0.1] text-white'
                          : isGirlsTheme
                            ? 'border-[#E2B4BD]/40 bg-white/70 text-[#4A4A4A] hover:bg-white'
                            : 'border-white/10 bg-[#0B121B]/75 text-text-secondary hover:border-white/25 hover:bg-white/[0.06]'
                      } ${isArabic ? 'text-right' : 'text-left'}`}
                    >
                      <div className="flex items-center gap-2">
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
          </div>
        </section>
      </div>
    </div>
  );
}
