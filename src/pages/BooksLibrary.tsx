import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ClipboardList, Crown, TrendingUp } from 'lucide-react';
import { Header } from '../components/ui/Header';
import { Card } from '../components/ui/Card';
import { Tank1PlanScreen } from './Tank1PlanScreen';
import { T2PlanScreen } from './T2PlanScreen';
import { T2BulkingPlanScreen } from './T2BulkingPlanScreen';
import { T3PlanScreen } from './T3PlanScreen';
import { PeachPlanScreen } from './PeachPlanScreen';
import { AppLanguage, LocalizedLanguageRecord, getActiveLanguage } from '../services/language';
import { BOOK_USAGE_UPDATED_EVENT, readBookUsage, type BookUsageMap } from '../services/bookUsage';
import { getAssignedBookPlan } from '../services/bookPlanSelection';
import { useScrollToTopOnChange } from '../shared/scroll';
import { getAppAssetUrl } from '../services/workoutMedia';

const tank1CoverImage = getAppAssetUrl('emoji/T-1.png');
const vipIcon = getAppAssetUrl('emoji/vip.png');

interface BooksLibraryProps {
  onBack: () => void;
  embedded?: boolean;
  themeVariant?: 'default' | 'girls';
}

type BooksLibraryCopy = {
  title: string;
  intro: string;
  openPlan: string;
  notUsedYet: string;
  activeNow: string;
  premium: string;
  t2CoverSubtitle: string;
  t2BulkCoverSubtitle: string;
  t3CoverSubtitle: string;
  tank1Badge: string;
  tank1Author: string;
  tank1Description: string;
  t2Badge: string;
  t2Author: string;
  t2Description: string;
  t2BulkBadge: string;
  t2BulkAuthor: string;
  t2BulkDescription: string;
  t3Badge: string;
  t3Author: string;
  t3Description: string;
};

const BOOKS_LIBRARY_I18N: LocalizedLanguageRecord<BooksLibraryCopy> = {
  en: {
    title: 'Plans',
    intro: 'Open your RepSet plan templates and review the full structure before applying one.',
    openPlan: 'Open Plan',
    notUsedYet: 'Not used yet',
    activeNow: 'Active now',
    premium: 'Premium',
    t2CoverSubtitle: 'Cutting',
    t2BulkCoverSubtitle: 'Bulking',
    t3CoverSubtitle: 'Hypertrophy',
    tank1Badge: 'RepSet Plan Template',
    tank1Author: 'By RepSet',
    tank1Description: 'Tank-1 is a RepSet bodybuilding plan with Month 1 and Month 2 progression, exact pairings, technique instructions, and RepSet coaching comments for every day.',
    t2Badge: 'RepSet Cutting Template',
    t2Author: 'By RepSet',
    t2Description: 'T-2 is an elite cutting plan for posterior thickness, upper chest fullness, 3D back density, Tom Platz-style legs, round delts, clean arms, and recovery.',
    t2BulkBadge: 'RepSet Bulking Template',
    t2BulkAuthor: 'By RepSet',
    t2BulkDescription: 'T-2 Bulking is a 2-week rotating mass plan with a strength week, a hypertrophy stretch week, and smart overload built around chest, back, and leg growth.',
    t3Badge: 'RepSet Hypertrophy Template',
    t3Author: 'By RepSet',
    t3Description: 'T-3 is an 8-week PLP + Upper/Lower hypertrophy plan with Pull, Legs, Push, Rest, Upper, Lower, Rest scheduling and 72-hour lower-body recovery spacing.',
  },
  ar: {
    title: 'الخطط',
    intro: 'افتح قوالب خطط RepSet وراجع الهيكل الكامل قبل تطبيق أي خطة.',
    openPlan: 'افتح الخطة',
    notUsedYet: 'لم تستخدمه بعد',
    activeNow: 'نشطة الآن',
    premium: 'Premium',
    t2CoverSubtitle: 'تنشيف',
    t2BulkCoverSubtitle: 'تضخيم',
    t3CoverSubtitle: 'تضخيم',
    tank1Badge: 'قالب خطة RepSet',
    tank1Author: 'بواسطة RepSet',
    tank1Description: 'Tank-1 هي خطة كمال أجسام من RepSet مع تدرج للشهر الأول والشهر الثاني، واقترانات دقيقة، وتعليمات تكنيك، وملاحظات تدريب RepSet لكل يوم.',
    t2Badge: 'قالب تنشيف من RepSet',
    t2Author: 'بواسطة RepSet',
    t2Description: 'T-2 هي خطة تنشيف لمدة 8 أسابيع تعتمد على التناوب بين أسابيع الكثافة وأسابيع الضخ مع قواعد تدرج ذكية وتحكم في الكارديو حسب الإجهاد.',
    t2BulkBadge: 'قالب تضخيم من RepSet',
    t2BulkAuthor: 'بواسطة RepSet',
    t2BulkDescription: 'T-2 للتضخيم هي خطة كتلة بدوران أسبوعين تجمع بين أسبوع قوة وأسبوع تضخيم تمددي مع تدرج ذكي لزيادة الصدر والظهر والأرجل.',
    t3Badge: 'قالب تضخيم من RepSet',
    t3Author: 'بواسطة RepSet',
    t3Description: 'T-3 هي خطة تضخيم 8 أسابيع بنظام Pull وLegs وPush وUpper وLower مع حماية 72 ساعة لاستشفاء الجزء السفلي.',
  },
  it: {
    title: 'Piani',
    intro: 'Apri i template piano RepSet e rivedi la struttura completa prima di applicarne uno.',
    openPlan: 'Apri Piano',
    notUsedYet: 'Non usato ancora',
    activeNow: 'Attivo ora',
    premium: 'Premium',
    t2CoverSubtitle: 'Definizione',
    t2BulkCoverSubtitle: 'Massa',
    t3CoverSubtitle: 'Ipertrofia',
    tank1Badge: 'Template Piano RepSet',
    tank1Author: 'Di RepSet',
    tank1Description: 'Tank-1 e un piano bodybuilding RepSet con progressione del mese 1 e del mese 2, abbinamenti esatti, istruzioni tecniche e commenti coaching RepSet per ogni giorno.',
    t2Badge: 'Template Cutting RepSet',
    t2Author: 'Di RepSet',
    t2Description: 'T-2 e una rotazione cutting settimanale con priorita a femorali, glutei, petto alto, dorsali, deltoidi laterali e aggiustamenti basati sulla fatica.',
    t2BulkBadge: 'Template Bulk RepSet',
    t2BulkAuthor: 'Di RepSet',
    t2BulkDescription: 'T-2 Bulking e un piano massa a rotazione di 2 settimane con una settimana forza, una settimana stretch hypertrophy e overload smart.',
    t3Badge: 'Template Ipertrofia RepSet',
    t3Author: 'Di RepSet',
    t3Description: 'T-3 e un piano ipertrofia di 8 settimane PLP + Upper/Lower con recupero lower-body protetto da 72 ore.',
  },
  de: {
    title: 'Plaene',
    intro: 'Oeffne deine RepSet-Planvorlagen und pruefe die komplette Struktur, bevor du eine uebernimmst.',
    openPlan: 'Plan Oeffnen',
    notUsedYet: 'Noch nicht genutzt',
    activeNow: 'Jetzt aktiv',
    premium: 'Premium',
    t2CoverSubtitle: 'Definition',
    t2BulkCoverSubtitle: 'Aufbau',
    t3CoverSubtitle: 'Hypertrophie',
    tank1Badge: 'RepSet-Planvorlage',
    tank1Author: 'Von RepSet',
    tank1Description: 'Tank-1 ist ein RepSet-Bodybuilding-Plan mit Monat-1- und Monat-2-Fortschritt, exakten Kombinationen, Technikhinweisen und RepSet-Coaching-Kommentaren fuer jeden Tag.',
    t2Badge: 'RepSet-Cutting-Vorlage',
    t2Author: 'Von RepSet',
    t2Description: 'T-2 ist eine woechentliche Cutting-Rotation mit Fokus auf Hamstrings, Glutes, obere Brust, Lats, seitliche Schultern und fatiguebasierten Anpassungen.',
    t2BulkBadge: 'RepSet-Bulking-Vorlage',
    t2BulkAuthor: 'Von RepSet',
    t2BulkDescription: 'T-2 Bulking ist ein 2-Wochen-Masseplan mit Kraftwoche, Stretch-Hypertrophie-Woche und smartem Overload fuer Brust, Ruecken und Beine.',
    t3Badge: 'RepSet-Hypertrophie-Vorlage',
    t3Author: 'Von RepSet',
    t3Description: 'T-3 ist ein 8-Wochen-PLP + Upper/Lower-Hypertrophieplan mit 72 Stunden Lower-Body-Erholung.',
  },
  fr: {
    title: 'Plans',
    intro: 'Ouvre les modeles de plans RepSet et consulte la structure complete avant d en appliquer un.',
    openPlan: 'Ouvrir le plan',
    notUsedYet: 'Pas encore utilise',
    activeNow: 'Actif maintenant',
    premium: 'Premium',
    t2CoverSubtitle: 'Seche',
    t2BulkCoverSubtitle: 'Prise de masse',
    t3CoverSubtitle: 'Hypertrophie',
    tank1Badge: 'Modele de plan RepSet',
    tank1Author: 'Par RepSet',
    tank1Description: 'Tank-1 est un plan bodybuilding RepSet avec progression Mois 1 et Mois 2, associations precises, consignes techniques et commentaires coaching RepSet pour chaque jour.',
    t2Badge: 'Modele Cutting RepSet',
    t2Author: 'Par RepSet',
    t2Description: 'T-2 est une rotation de seche hebdomadaire avec priorite aux ischios, fessiers, haut de poitrine, dorsaux, deltoides lateraux et ajustements selon la fatigue.',
    t2BulkBadge: 'Modele Bulking RepSet',
    t2BulkAuthor: 'Par RepSet',
    t2BulkDescription: 'T-2 Bulking est un plan de prise de masse rotatif sur 2 semaines avec une semaine force, une semaine hypertrophie etiree et un overload intelligent centre sur la croissance du torse, du dos et des jambes.',
    t3Badge: 'Modele Hypertrophie RepSet',
    t3Author: 'Par RepSet',
    t3Description: 'T-3 est un plan hypertrophie PLP + Upper/Lower de 8 semaines avec au moins 72 heures entre les seances bas du corps.',
  },
};

const formatBookUsage = (language: AppLanguage, count: number, emptyLabel: string) => {
  if (count <= 0) return emptyLabel;

  switch (language) {
    case 'ar':
      return `استخدمته ${count} مرة`;
    case 'it':
      return `Usato ${count} volte`;
    case 'de':
      return `${count}x genutzt`;
    case 'fr':
      return `Utilise ${count} ${count === 1 ? 'fois' : 'fois'}`;
    case 'en':
    default:
      return `Used ${count} ${count === 1 ? 'time' : 'times'}`;
  }
};

const getPremiumOfferCopy = (language: AppLanguage) => {
  switch (language) {
    case 'ar':
      return { top: 'Premium plans', bottom: 'Tap to open', button: 'Get Offer' };
    case 'it':
      return { top: 'Piani Premium', bottom: 'Tocca per aprire', button: 'Get Offer' };
    case 'de':
      return { top: 'Premium-Plaene', bottom: 'Tippen zum Oeffnen', button: 'Get Offer' };
    case 'fr':
      return { top: 'Plans Premium', bottom: 'Appuie pour ouvrir', button: 'Get Offer' };
    case 'en':
    default:
      return { top: 'Premium plans', bottom: 'Tap to open', button: 'Get Offer' };
  }
};

const isGirlsStyleValue = (value: unknown) => {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'woman' || normalized === 'female' || normalized === 'f' || normalized === 'girl' || normalized === 'girls' || normalized === 'femme';
};

const GIRLS_BOOK_CARD_CLASS =
  'border !border-[#E2B4BD]/55 !bg-[linear-gradient(145deg,rgba(255,255,255,0.90),rgba(255,245,245,0.78)_54%,rgba(207,236,243,0.22))] !shadow-[0_18px_48px_rgba(226,180,189,0.20)] ring-1 ring-white/45 hover:!border-[#F9B2D7]/80 hover:!shadow-[0_22px_56px_rgba(249,178,215,0.25)]';

const readStyleGender = () => {
  try {
    return String(localStorage.getItem('appStyleGender') || '').trim().toLowerCase();
  } catch {
    return '';
  }
};

function PremiumOfferButton({
  topLabel,
  bottomLabel,
  buttonLabel,
  expanded,
  onClick,
}: {
  topLabel: string;
  bottomLabel: string;
  buttonLabel: string;
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <div className={`premium-offer-btn-container ${expanded ? 'premium-offer-btn-container--open' : ''}`}>
      <div className="premium-offer-btn-drawer premium-offer-transition-top">{topLabel}</div>
      <div className="premium-offer-btn-drawer premium-offer-transition-bottom">{bottomLabel}</div>

      <button type="button" className="premium-offer-btn" onClick={onClick} aria-expanded={expanded}>
        <span className="premium-offer-btn-text">{buttonLabel}</span>
      </button>

      {Array.from({ length: 4 }).map((_, index) => (
        <svg
          key={index}
          className="premium-offer-btn-corner"
          viewBox="0 0 32 32"
          aria-hidden="true"
        >
          <path d="M32,32C14.355,32,0,17.645,0,0h.985c0,17.102,13.913,31.015,31.015,31.015v.985Z" />
        </svg>
      ))}
    </div>
  );
}

function PremiumCover({
  title,
  subtitle,
  tint,
  overlay,
  coverImageAlt,
  isGirlsTheme = false,
}: {
  title: string;
  subtitle: string;
  tint: string;
  overlay: string;
  coverImageAlt: string;
  isGirlsTheme?: boolean;
}) {
  return (
    <div
      className={`relative flex aspect-[2/3] w-16 shrink-0 flex-col justify-between overflow-hidden rounded-lg border ${
        isGirlsTheme ? 'border-[#E2B4BD]/50 bg-[#FFF7F7]' : `border-white/10 ${tint}`
      } p-2`}
    >
      <img src={tank1CoverImage} alt={coverImageAlt} className={`absolute inset-0 h-full w-full object-cover ${isGirlsTheme ? 'opacity-35' : 'opacity-45'}`} />
      <div className={`absolute inset-0 ${isGirlsTheme ? 'bg-[linear-gradient(160deg,rgba(255,247,247,0.2),rgba(183,110,138,0.55))]' : overlay}`} />
      <div className={`absolute right-1 top-1 rounded-full border p-1 ${isGirlsTheme ? 'border-white/70 bg-white/65' : 'border-white/15 bg-black/35'}`}>
        <img src={vipIcon} alt="VIP" className="h-3.5 w-3.5 object-contain" />
      </div>
      <div className={`relative text-[8px] font-semibold uppercase tracking-[0.18em] ${isGirlsTheme ? 'text-white/85' : 'text-white/80'}`}>RepSet</div>
      <div className="relative">
        <div className="font-electrolize text-xl leading-none text-white">{title}</div>
        <div className="mt-1 text-[8px] font-semibold uppercase tracking-[0.18em] text-white/85">{subtitle}</div>
      </div>
    </div>
  );
}

function BookCard({
  title,
  badge,
  author,
  description,
  usageLabel,
  usageActive,
  activeLabel,
  isCurrentPlan,
  premiumLabel,
  isPremium,
  openLabel,
  onClick,
  cover,
  className,
  isGirlsTheme = false,
}: {
  title: string;
  badge: string;
  author: string;
  description: string;
  usageLabel: string;
  usageActive: boolean;
  activeLabel: string;
  isCurrentPlan: boolean;
  premiumLabel: string;
  isPremium: boolean;
  openLabel: string;
  onClick: () => void;
  cover: React.ReactNode;
  className: string;
  isGirlsTheme?: boolean;
}) {
  return (
    <Card
      onClick={onClick}
      className={`cursor-pointer p-4 transition-colors ${
        isGirlsTheme
          ? GIRLS_BOOK_CARD_CLASS
          : `hover:border-accent/40 ${className}`
      }`}
    >
      <div className="flex gap-4">
        {cover}
        <div className="flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                isGirlsTheme ? 'border border-[#E2B4BD]/35 bg-[#F9B2D7]/24 text-[#8A4D62]' : 'bg-emerald-500/15 text-emerald-200'
              }`}
            >
              {badge}
            </div>
            {isPremium && (
              <div
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] ${
                  isGirlsTheme ? 'border-[#E7B85E]/35 bg-[#FFF1C8]/70 text-[#7A5A18]' : 'border-yellow-300/30 bg-yellow-300/10 text-yellow-100'
                }`}
              >
                <img src={vipIcon} alt="VIP" className="h-3 w-3 object-contain" />
                {premiumLabel}
              </div>
            )}
            <div
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] ${
                usageActive
                  ? isGirlsTheme
                    ? 'border-[#D78DA4]/45 bg-[#F6B6C8]/35 text-[#9B526C]'
                    : 'border-accent/30 bg-accent/10 text-accent'
                  : isGirlsTheme
                    ? 'border-[#E2B4BD]/45 bg-white/75 text-[#795E67] shadow-[0_6px_14px_rgba(226,180,189,0.10)]'
                    : 'border-white/10 bg-white/5 text-text-secondary'
              }`}
            >
              <TrendingUp size={10} />
              {usageLabel}
            </div>
            {isCurrentPlan && (
              <div
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] ${
                  isGirlsTheme ? 'border-[#D78DA4]/50 bg-[#F6B6C8]/40 text-[#8A4D62]' : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
                }`}
              >
                <Crown size={10} />
                {activeLabel}
              </div>
            )}
          </div>
          <h3 className={`font-bold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>{title}</h3>
          <p className={`mb-2 text-xs ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>{author}</p>
          <p className={`text-xs ${isGirlsTheme ? 'text-[#8F707A]' : 'text-text-tertiary'}`}>{description}</p>
          <div className={`mt-3 inline-flex items-center gap-1 rounded-full text-xs font-bold ${isGirlsTheme ? 'border border-[#F9B2D7]/45 bg-white/55 px-2.5 py-1.5 text-[#B76E8A] shadow-[0_8px_18px_rgba(226,180,189,0.12)]' : 'text-accent'}`}>
            <ClipboardList size={12} /> {openLabel}
          </div>
        </div>
        <ArrowRight size={16} className={`mt-1 shrink-0 ${isGirlsTheme ? 'text-[#A98490]' : 'text-text-secondary'}`} />
      </div>
    </Card>
  );
}

export function BooksLibrary({ onBack, embedded = false, themeVariant = 'default' }: BooksLibraryProps) {
  const [activePlan, setActivePlan] = useState<'tank-1' | 't-2' | 't-2-bulk' | 't-3' | 'peach' | null>(null);
  const [showPremiumPlans, setShowPremiumPlans] = useState(() => embedded);
  const [language, setLanguage] = useState<AppLanguage>(() => getActiveLanguage());
  const [usage, setUsage] = useState<BookUsageMap>(() => readBookUsage());
  const [assignedPlanId, setAssignedPlanId] = useState(() => getAssignedBookPlan().id);
  const [styleGender, setStyleGender] = useState(() => readStyleGender());
  const copy = useMemo(() => BOOKS_LIBRARY_I18N[language] || BOOKS_LIBRARY_I18N.en, [language]);
  const premiumOfferCopy = useMemo(() => getPremiumOfferCopy(language), [language]);
  const isGirlsTheme = themeVariant === 'girls' || (themeVariant === 'default' && isGirlsStyleValue(styleGender));

  useScrollToTopOnChange([activePlan]);

  useEffect(() => {
    const handleLanguageChange = (event: Event) => {
      const nextLanguage = (event as CustomEvent<{ language?: AppLanguage }>).detail?.language;
      setLanguage(nextLanguage || getActiveLanguage());
    };
    const handleUsageChange = () => {
      setUsage(readBookUsage());
      setAssignedPlanId(getAssignedBookPlan().id);
    };
    const handleStyleGenderChange = () => setStyleGender(readStyleGender());

    window.addEventListener('app-language-changed', handleLanguageChange);
    window.addEventListener(BOOK_USAGE_UPDATED_EVENT, handleUsageChange);
    window.addEventListener('program-updated', handleUsageChange);
    window.addEventListener('storage', handleUsageChange);
    window.addEventListener('storage', handleStyleGenderChange);
    window.addEventListener('repset:app-style-gender-changed', handleStyleGenderChange);

    return () => {
      window.removeEventListener('app-language-changed', handleLanguageChange);
      window.removeEventListener(BOOK_USAGE_UPDATED_EVENT, handleUsageChange);
      window.removeEventListener('program-updated', handleUsageChange);
      window.removeEventListener('storage', handleUsageChange);
      window.removeEventListener('storage', handleStyleGenderChange);
      window.removeEventListener('repset:app-style-gender-changed', handleStyleGenderChange);
    };
  }, []);

  if (activePlan === 'tank-1') return <Tank1PlanScreen onBack={() => setActivePlan(null)} />;
  if (activePlan === 't-2') return <T2PlanScreen onBack={() => setActivePlan(null)} />;
  if (activePlan === 't-2-bulk') return <T2BulkingPlanScreen onBack={() => setActivePlan(null)} />;
  if (activePlan === 't-3') return <T3PlanScreen onBack={() => setActivePlan(null)} />;
  if (activePlan === 'peach') return <PeachPlanScreen onBack={() => setActivePlan(null)} />;

  return (
    <div
      className={`flex flex-1 flex-col ${
        isGirlsTheme
          ? 'bg-transparent text-[#4A4A4A]'
          : 'bg-background'
      } ${embedded ? '' : 'min-h-screen pb-24'}`}
    >
      {!embedded && (
        <div className="px-4 pt-2 sm:px-6">
          <Header title={copy.title} onBack={onBack} />
        </div>
      )}

      <div className={`space-y-4 ${embedded ? '' : 'px-4 sm:px-6'}`}>
        {!embedded && (
          <div className={`rounded-2xl border px-4 py-4 ${isGirlsTheme ? 'border-[#E2B4BD]/45 bg-white/70 shadow-[0_18px_48px_rgba(170,110,130,0.14)]' : 'border-white/12 bg-white/5'}`}>
            <p className={`text-sm ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>{copy.intro}</p>
          </div>
        )}

        {isGirlsTheme ? (
          <BookCard
            title="Peach"
            badge="Female Physique Template"
            author="By RepSet"
            description="Peach is a 4-day, 8-week women-focused hypertrophy plan for glutes, legs, shoulders, back shape, and core."
            usageLabel={formatBookUsage(language, usage.peach?.appliedCount || 0, copy.notUsedYet)}
            usageActive={(usage.peach?.appliedCount || 0) > 0}
            activeLabel={copy.activeNow}
            isCurrentPlan={assignedPlanId === 'peach'}
            premiumLabel={copy.premium}
            isPremium={false}
            openLabel={copy.openPlan}
            onClick={() => setActivePlan('peach')}
            className="border border-[#E2B4BD]/50 bg-white/72"
            isGirlsTheme={isGirlsTheme}
            cover={(
              <div className="relative flex aspect-[2/3] w-16 shrink-0 flex-col justify-between overflow-hidden rounded-lg border border-[#E2B4BD]/50 bg-[#FFF7F7] p-2">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_18%,rgba(249,178,215,0.56),transparent_38%),linear-gradient(160deg,#FFF7F7,#F6B6C8)]" />
                <div className="relative text-[8px] font-semibold uppercase tracking-[0.18em] text-[#8A4D62]">RepSet</div>
                <div className="relative">
                  <div className="font-electrolize text-xl leading-none text-[#4A4A4A]">Peach</div>
                  <div className="mt-1 text-[8px] font-semibold uppercase tracking-[0.18em] text-[#8A4D62]">Glutes</div>
                </div>
              </div>
            )}
          />
        ) : (
          <BookCard
            title="Tank-1"
            badge={copy.tank1Badge}
            author={copy.tank1Author}
            description={copy.tank1Description}
            usageLabel={formatBookUsage(language, usage['tank-1']?.appliedCount || 0, copy.notUsedYet)}
            usageActive={(usage['tank-1']?.appliedCount || 0) > 0}
            activeLabel={copy.activeNow}
            isCurrentPlan={assignedPlanId === 'tank-1'}
            premiumLabel={copy.premium}
            isPremium={false}
            openLabel={copy.openPlan}
            onClick={() => setActivePlan('tank-1')}
            className="border border-accent/20 bg-accent/5"
            isGirlsTheme={isGirlsTheme}
            cover={(
              <div className="aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-gradient-to-br from-accent/30 via-accent/10 to-white/10">
                <img src={tank1CoverImage} alt="Tank-1 cover" className="h-full w-full object-cover" />
              </div>
            )}
          />
        )}

        {!embedded && !isGirlsTheme && (
          <div className="py-3">
          <PremiumOfferButton
            topLabel={premiumOfferCopy.top}
            bottomLabel={premiumOfferCopy.bottom}
            buttonLabel={premiumOfferCopy.button}
            expanded={showPremiumPlans}
            onClick={() => setShowPremiumPlans(true)}
          />
          </div>
        )}

        {showPremiumPlans && !isGirlsTheme && (
          <div className="space-y-4 animate-premium-plan-reveal">
        <BookCard
          title="T-2"
          badge={copy.t2Badge}
          author={copy.t2Author}
          description={copy.t2Description}
          usageLabel={formatBookUsage(language, usage['t-2']?.appliedCount || 0, copy.notUsedYet)}
          usageActive={(usage['t-2']?.appliedCount || 0) > 0}
          activeLabel={copy.activeNow}
          isCurrentPlan={assignedPlanId === 't-2'}
          premiumLabel={copy.premium}
          isPremium
          openLabel={copy.openPlan}
          onClick={() => setActivePlan('t-2')}
          className="border border-white/12 bg-white/5"
          isGirlsTheme={isGirlsTheme}
          cover={(
            <PremiumCover
              title="T-2"
              subtitle={language === 'ar' ? 'تنشيف' : language === 'it' ? 'Definizione' : language === 'de' ? 'Definition' : language === 'fr' ? copy.t2CoverSubtitle : 'Cutting'}
              tint="bg-[radial-gradient(circle_at_top_left,rgba(201,255,89,0.45),transparent_38%),linear-gradient(160deg,rgba(24,30,18,1),rgba(44,55,35,0.96))]"
              overlay="bg-[linear-gradient(160deg,rgba(24,30,18,0.55),rgba(44,55,35,0.92))]"
              coverImageAlt="T-2 cover"
              isGirlsTheme={isGirlsTheme}
            />
          )}
        />

        <BookCard
          title="T-2 Bulking"
          badge={copy.t2BulkBadge}
          author={copy.t2BulkAuthor}
          description={copy.t2BulkDescription}
          usageLabel={formatBookUsage(language, usage['t-2-bulk']?.appliedCount || 0, copy.notUsedYet)}
          usageActive={(usage['t-2-bulk']?.appliedCount || 0) > 0}
          activeLabel={copy.activeNow}
          isCurrentPlan={assignedPlanId === 't-2-bulk'}
          premiumLabel={copy.premium}
          isPremium
          openLabel={copy.openPlan}
          onClick={() => setActivePlan('t-2-bulk')}
          className="border border-orange-300/20 bg-orange-300/5"
          isGirlsTheme={isGirlsTheme}
          cover={(
            <PremiumCover
              title="T-2"
              subtitle={language === 'ar' ? 'تضخيم' : language === 'it' ? 'Massa' : language === 'de' ? 'Aufbau' : language === 'fr' ? copy.t2BulkCoverSubtitle : 'Bulking'}
              tint="bg-[radial-gradient(circle_at_top_left,rgba(255,178,89,0.5),transparent_40%),linear-gradient(160deg,rgba(46,26,17,1),rgba(75,45,29,0.96))]"
              overlay="bg-[linear-gradient(160deg,rgba(46,26,17,0.55),rgba(75,45,29,0.92))]"
              coverImageAlt="T-2 Bulking cover"
              isGirlsTheme={isGirlsTheme}
            />
          )}
        />

        <BookCard
          title="T-3"
          badge={copy.t3Badge}
          author={copy.t3Author}
          description={copy.t3Description}
          usageLabel={formatBookUsage(language, usage['t-3']?.appliedCount || 0, copy.notUsedYet)}
          usageActive={(usage['t-3']?.appliedCount || 0) > 0}
          activeLabel={copy.activeNow}
          isCurrentPlan={assignedPlanId === 't-3'}
          premiumLabel={copy.premium}
          isPremium
          openLabel={copy.openPlan}
          onClick={() => setActivePlan('t-3')}
          className="border border-sky-300/20 bg-sky-300/5"
          isGirlsTheme={isGirlsTheme}
          cover={(
            <PremiumCover
              title="T-3"
              subtitle={copy.t3CoverSubtitle}
              tint="bg-[radial-gradient(circle_at_top_left,rgba(125,211,252,0.5),transparent_40%),linear-gradient(160deg,rgba(16,32,46,1),rgba(20,54,75,0.96))]"
              overlay="bg-[linear-gradient(160deg,rgba(16,32,46,0.55),rgba(20,54,75,0.92))]"
              coverImageAlt="T-3 cover"
              isGirlsTheme={isGirlsTheme}
            />
          )}
        />
          </div>
        )}
      </div>
    </div>
  );
}
