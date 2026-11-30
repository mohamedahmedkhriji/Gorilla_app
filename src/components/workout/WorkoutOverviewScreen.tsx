import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Header } from '../ui/Header';
import { HOME_CARD_OVERLAY_CLASS } from '../home/homeCardStyles';
import { MuscleSvgBadge } from './MuscleSvgBadge';
import {
  IsolatedMuscleModal,
  getAnatomyCopy,
  resolveMuscleAnatomyTarget,
} from '../progress/IsolatedMuscleModal';
import { AppLanguage, LocalizedLanguageRecord, getActiveLanguage, normalizeLocalizedValue } from '../../services/language';
import { translateProgramText } from '../../services/programI18n';
import { playMyPlanSound } from '../../services/appSounds';
import type { WorkoutAssignmentHistoryEntry } from '../../services/todayWorkoutSelection';
import { formatWorkoutDayLabel } from '../../services/workoutDayLabel';
import {
  buildT2PremiumCardMeta,
  getActiveT2PremiumConfig,
} from '../../services/premiumPlan';

type WorkoutOverviewCard = {
  key: string;
  dayLabel: string;
  workoutName: string;
  exerciseCount: number;
  exerciseNames: string[];
  targetMuscles: string[];
  isToday: boolean;
  isRecommendedNext?: boolean;
  isPickedForToday?: boolean;
  isCompletedToday?: boolean;
  isCompleted?: boolean;
};

interface WorkoutOverviewScreenProps {
  onBack: () => void;
  onSelectWorkout: (workoutKey: string) => void;
  onPickWorkoutForToday: (workoutKey: string) => void;
  onOpenNewPlanFlow?: () => void;
  currentDayLabel: string;
  workouts: WorkoutOverviewCard[];
  selectedTodayWorkoutName?: string;
  selectedTodayWorkoutDayLabel?: string;
  hasTodaySelection?: boolean;
  isTodaySelectionCompleted?: boolean;
  isTodayPlanLocked?: boolean;
  isPlanCompleted?: boolean;
  recommendedWorkout?: {
    workoutName: string;
    dayLabel: string;
  } | null;
  userProgram?: any;
  assignmentHistory?: WorkoutAssignmentHistoryEntry[];
  loading?: boolean;
  error?: string | null;
}

const AR_DAY_LABELS: Record<string, string> = {
  monday: 'الاثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة',
  saturday: 'السبت',
  sunday: 'الأحد',
};

const AR_MUSCLE_LABELS: Record<string, string> = {
  chest: 'الصدر',
  back: 'الظهر',
  shoulders: 'الأكتاف',
  'front shoulders': 'الأكتاف الأمامية',
  'side shoulders': 'الأكتاف الجانبية',
  'rear shoulders': 'الأكتاف الخلفية',
  triceps: 'الترايسبس',
  biceps: 'البايسبس',
  abs: 'البطن',
  quadriceps: 'الرباعية',
  hamstrings: 'الخلفية',
  calves: 'السمانة',
  forearms: 'الساعد',
  glutes: 'الألوية',
  adductors: 'المقربات',
  general: 'عام',
};

const IT_MUSCLE_LABELS: Record<string, string> = {
  chest: 'Petto',
  back: 'Schiena',
  shoulders: 'Spalle',
  'front shoulders': 'Spalle anteriori',
  'side shoulders': 'Spalle laterali',
  'rear shoulders': 'Spalle posteriori',
  triceps: 'Tricipiti',
  biceps: 'Bicipiti',
  abs: 'Addome',
  quadriceps: 'Quadricipiti',
  hamstrings: 'Femorali',
  calves: 'Polpacci',
  forearms: 'Avambracci',
  glutes: 'Glutei',
  adductors: 'Adduttori',
  general: 'Generale',
};

const DE_MUSCLE_LABELS: Record<string, string> = {
  chest: 'Brust',
  back: 'Ruecken',
  shoulders: 'Schultern',
  'front shoulders': 'Vordere Schultern',
  'side shoulders': 'Seitliche Schultern',
  'rear shoulders': 'Hintere Schultern',
  triceps: 'Trizeps',
  biceps: 'Bizeps',
  abs: 'Bauch',
  quadriceps: 'Quadrizeps',
  hamstrings: 'Beinbeuger',
  calves: 'Waden',
  forearms: 'Unterarme',
  glutes: 'Gesaess',
  adductors: 'Adduktoren',
  general: 'Allgemein',
};

const COPY = {
  en: {
    title: 'My Plan',
    heroEyebrow: 'Current Day',
    heroBody: 'No session selected yet. Choose the best fit for today.',
    heroSelectedEyebrow: 'Saved For Today',
    heroSelectedBody: 'This session is set for today.',
    heroLockedBody: 'Today is in progress. Complete it to unlock the rest.',
    heroCompletedBody: 'Today is completed. Use the next suggestion when you are ready.',
    heroLabelToday: 'اليوم',
    heroLabelStatus: 'الحالة',
    heroLabelNext: 'التالي',
    heroStatusNoPlan: 'لا توجد خطة مختارة',
    heroStatusPicked: 'مجدول لليوم',
    heroStatusLocked: 'قيد التنفيذ',
    heroStatusCompleted: 'مكتمل اليوم',
    heroNextFallback: 'اختر حصة لمعرفة التالي.',
    heroCtaStartToday: 'ابدأ اليوم',
    heroCtaContinueToday: 'أكمل اليوم',
    heroCtaViewNext: 'عرض الجلسة التالية',
    heroCtaPickRecommended: 'اجعلها خطة اليوم',
    heroCtaBrowse: 'تصفح الخطة',
    progressTitle: 'تقدم الخطة',
    progressSummary: (completed: number, total: number) => `${completed} من ${total} جلسات مكتملة`,
    progressHint: 'حافظ على الزخم دون إرهاق التعافي.',
    agendaTitle: 'أجندة 30 يوماً',
    agendaSubtitle: 'جدول تدريبك مع وضوح اليوم وما التالي.',
    recommendedReason: 'مُحسّن لتوازن التعافي.',
    completedReason: 'تم تسجيله وتحديث التعافي.',
    lockedReason: 'يفتح بعد جلسة اليوم.',
    futureReason: 'جاهز عندما تكون.',
    todayReason: 'مُعد لليوم.',
    nextUpLabel: 'التالي',
    sectionTitle: 'Week Plan',
    recommendationTitle: 'Recommended Next',
    loading: 'Loading your week plan...',
    empty: 'No workout plan was found for this week yet.',
    error: 'Could not load your week plan.',
    recommendedNextBadge: 'المقترح التالي',
    pickedBadge: 'اليوم',
    completedBadge: 'مكتمل',
    lockedBadge: 'مقفل',
    pickForToday: 'اخترها لليوم',
    startMyWorkout: 'Start My Workout',
    planLocked: 'Plan Locked',
    pickedForToday: 'Picked for today',
    completedForToday: 'Completed today',
    confirmTodayPlanTitle: 'Use this as today\'s plan?',
    confirmTodayPlanBody: (workoutName: string) => `Set ${workoutName} as your workout for today?`,
    confirmTodayPlanYes: 'Yes',
    confirmTodayPlanNo: 'No',
    planFinishedTitle: 'Plan completed',
    planFinishedBody: 'You finished all weeks in this plan. Create a new plan to keep training next weeks.',
    createNewPlan: 'Create New Plan',
    exercisesIncluded: 'Exercises in this workout',
    showExercises: 'Show exercises',
    hideExercises: 'Hide exercises',
    noExercises: 'No exercises added yet.',
    exerciseCount: (count: number) => `${count} ${count === 1 ? 'exercise' : 'exercises'}`,
  },
  ar: {
    title: 'خطتي',
    heroEyebrow: 'يومك الحالي',
    heroBody: 'اختر بطاقة من الأسفل لحفظها كخطة تدريب اليوم.',
    heroSelectedEyebrow: 'محفوظ لليوم',
    heroSelectedBody: 'هذه هي الحصة المحفوظة لليوم حاليًا.',
    heroLockedBody: 'لقد بدأت تمرين اليوم بالفعل، لذلك أصبحت خطة اليوم مقفلة.',
    heroCompletedBody: 'تم تعليم حصة اليوم كمكتملة. اطلع على الاقتراح التالي عندما تكون جاهزًا.',
    heroLabelToday: 'Today',
    heroLabelStatus: 'Status',
    heroLabelNext: 'Next',
    heroStatusNoPlan: 'No plan selected',
    heroStatusPicked: 'Scheduled for today',
    heroStatusLocked: 'In progress',
    heroStatusCompleted: 'Completed today',
    heroNextFallback: 'Choose a session to see what is next.',
    heroCtaStartToday: 'Start Today',
    heroCtaContinueToday: 'Continue Today',
    heroCtaViewNext: 'View Next Session',
    heroCtaPickRecommended: 'Use As Today',
    heroCtaBrowse: 'Browse Plan',
    progressTitle: 'Plan Progress',
    progressSummary: (completed: number, total: number) => `${completed} of ${total} sessions completed`,
    progressHint: 'Keep momentum without overloading recovery.',
    agendaTitle: '30-Day Agenda',
    agendaSubtitle: 'Your training timeline with clear today and next states.',
    recommendedReason: 'Optimized for recovery balance.',
    completedReason: 'Logged and recovery updated.',
    lockedReason: 'Unlocks after today\'s session.',
    futureReason: 'Ready when you are.',
    todayReason: 'Set for today.',
    nextUpLabel: 'Next up',
    sectionTitle: 'خطة الأسبوع',
    recommendationTitle: 'الاقتراح التالي',
    loading: 'جارٍ تحميل خطة الأسبوع...',
    empty: 'لا توجد خطة تمارين لهذا الأسبوع بعد.',
    error: 'تعذر تحميل خطة الأسبوع.',
    recommendedNextBadge: 'Recommended Next',
    pickedBadge: 'Today',
    completedBadge: 'Completed',
    lockedBadge: 'Locked',
    pickForToday: 'Use as today',
    startMyWorkout: 'ابدأ تمريني',
    planLocked: 'الخطة مقفلة',
    pickedForToday: 'محفوظ لليوم',
    completedForToday: 'مكتمل اليوم',
    confirmTodayPlanTitle: 'استخدامها كخطة اليوم؟',
    confirmTodayPlanBody: (workoutName: string) => `هل تريد تعيين ${workoutName} كتمرين اليوم؟`,
    confirmTodayPlanYes: 'نعم',
    confirmTodayPlanNo: 'لا',
    planFinishedTitle: 'اكتملت الخطة',
    planFinishedBody: 'أنهيت جميع أسابيع هذه الخطة. أنشئ خطة جديدة لتكمل التدريب في الأسابيع القادمة.',
    createNewPlan: 'أنشئ خطة جديدة',
    exercisesIncluded: 'التمارين داخل هذا التمرين',
    showExercises: 'أظهر التمارين',
    hideExercises: 'أخفِ التمارين',
    noExercises: 'لم يتم إضافة تمارين بعد.',
    exerciseCount: (count: number) => `${count} ${count === 1 ? 'تمرين' : 'تمارين'}`,
  },
} as const;

const LOCALIZED_COPY: LocalizedLanguageRecord<typeof COPY.en> = {
  en: COPY.en,
  ar: {
    title: 'خطتي',
    heroEyebrow: 'يومك الحالي',
    heroBody: 'اختر بطاقة من الأسفل لحفظها كخطة تدريب اليوم.',
    heroSelectedEyebrow: 'محفوظ لليوم',
    heroSelectedBody: 'هذه هي الحصة المحفوظة لليوم حالياً.',
    heroLockedBody: 'لقد بدأت تمرين اليوم بالفعل، لذلك أصبحت خطة اليوم مقفلة.',
    heroCompletedBody: 'تم تعليم حصة اليوم كمكتملة. اطلع على الاقتراح التالي عندما تكون جاهزاً.',
    heroLabelToday: 'Today',
    heroLabelStatus: 'Status',
    heroLabelNext: 'Next',
    heroStatusNoPlan: 'No plan selected',
    heroStatusPicked: 'Scheduled for today',
    heroStatusLocked: 'In progress',
    heroStatusCompleted: 'Completed today',
    heroNextFallback: 'Choose a session to see what is next.',
    heroCtaStartToday: 'Start Today',
    heroCtaContinueToday: 'Continue Today',
    heroCtaViewNext: 'View Next Session',
    heroCtaPickRecommended: 'Use As Today',
    heroCtaBrowse: 'Browse Plan',
    progressTitle: 'Plan Progress',
    progressSummary: (completed: number, total: number) => `${completed} of ${total} sessions completed`,
    progressHint: 'Keep momentum without overloading recovery.',
    agendaTitle: '30-Day Agenda',
    agendaSubtitle: 'Your training timeline with clear today and next states.',
    recommendedReason: 'Optimized for recovery balance.',
    completedReason: 'Logged and recovery updated.',
    lockedReason: 'Unlocks after today\'s session.',
    futureReason: 'Ready when you are.',
    todayReason: 'Set for today.',
    nextUpLabel: 'Next up',
    sectionTitle: 'خطة الأسبوع',
    recommendationTitle: 'الاقتراح التالي',
    loading: 'جارٍ تحميل خطة الأسبوع...',
    empty: 'لا توجد خطة تمارين لهذا الأسبوع بعد.',
    error: 'تعذر تحميل خطة الأسبوع.',
    recommendedNextBadge: 'Recommended Next',
    pickedBadge: 'Today',
    completedBadge: 'Completed',
    lockedBadge: 'Locked',
    pickForToday: 'Use as today',
    startMyWorkout: 'ابدأ تمريني',
    planLocked: 'الخطة مقفلة',
    pickedForToday: 'محفوظ لليوم',
    completedForToday: 'مكتمل اليوم',
    confirmTodayPlanTitle: 'استخدامها كخطة اليوم؟',
    confirmTodayPlanBody: (workoutName: string) => `هل تريد تعيين ${workoutName} كتمرين اليوم؟`,
    confirmTodayPlanYes: 'نعم',
    confirmTodayPlanNo: 'لا',
    planFinishedTitle: 'اكتملت الخطة',
    planFinishedBody: 'أنهيت جميع أسابيع هذه الخطة. أنشئ خطة جديدة لتكمل التدريب في الأسابيع القادمة.',
    createNewPlan: 'أنشئ خطة جديدة',
    exercisesIncluded: 'التمارين داخل هذا التمرين',
    showExercises: 'أظهر التمارين',
    hideExercises: 'أخفِ التمارين',
    noExercises: 'لم يتم إضافة تمارين بعد.',
    exerciseCount: (count: number) => `${count} ${count === 1 ? 'تمرين' : 'تمارين'}`,
  },
  it: {
    title: 'Il Mio Piano',
    heroEyebrow: 'Giorno Attuale',
    heroBody: 'Scegli una scheda qui sotto per salvarla come piano di oggi.',
    heroSelectedEyebrow: 'Salvato Per Oggi',
    heroSelectedBody: 'Questo e il workout attualmente salvato per oggi.',
    heroLockedBody: 'Hai gia iniziato il workout di oggi, quindi il piano di oggi e bloccato.',
    heroCompletedBody: 'Il workout di oggi e segnato come completato. Usa il suggerimento seguente quando sei pronto.',
    heroLabelToday: 'Today',
    heroLabelStatus: 'Status',
    heroLabelNext: 'Next',
    heroStatusNoPlan: 'No plan selected',
    heroStatusPicked: 'Scheduled for today',
    heroStatusLocked: 'In progress',
    heroStatusCompleted: 'Completed today',
    heroNextFallback: 'Choose a session to see what is next.',
    heroCtaStartToday: 'Start Today',
    heroCtaContinueToday: 'Continue Today',
    heroCtaViewNext: 'View Next Session',
    heroCtaPickRecommended: 'Use As Today',
    heroCtaBrowse: 'Browse Plan',
    progressTitle: 'Plan Progress',
    progressSummary: (completed: number, total: number) => `${completed} of ${total} sessions completed`,
    progressHint: 'Keep momentum without overloading recovery.',
    agendaTitle: '30-Day Agenda',
    agendaSubtitle: 'Your training timeline with clear today and next states.',
    recommendedReason: 'Optimized for recovery balance.',
    completedReason: 'Logged and recovery updated.',
    lockedReason: 'Unlocks after today\'s session.',
    futureReason: 'Ready when you are.',
    todayReason: 'Set for today.',
    nextUpLabel: 'Next up',
    sectionTitle: 'Piano Settimanale',
    recommendationTitle: 'Prossimo Consigliato',
    loading: 'Caricamento del tuo piano settimanale...',
    empty: 'Nessun piano di allenamento trovato per questa settimana.',
    error: 'Impossibile caricare il tuo piano settimanale.',
    recommendedNextBadge: 'Recommended Next',
    pickedBadge: 'Today',
    completedBadge: 'Completed',
    lockedBadge: 'Locked',
    pickForToday: 'Use as today',
    startMyWorkout: 'Inizia Il Mio Workout',
    planLocked: 'Piano Bloccato',
    pickedForToday: 'Scelto per oggi',
    completedForToday: 'Completato oggi',
    confirmTodayPlanTitle: 'Usarlo come piano di oggi?',
    confirmTodayPlanBody: (workoutName: string) => `Impostare ${workoutName} come allenamento di oggi?`,
    confirmTodayPlanYes: 'Si',
    confirmTodayPlanNo: 'No',
    planFinishedTitle: 'Piano completato',
    planFinishedBody: 'Hai finito tutte le settimane di questo piano. Crea un nuovo piano per continuare ad allenarti nelle prossime settimane.',
    createNewPlan: 'Crea Un Nuovo Piano',
    exercisesIncluded: 'Esercizi in questo workout',
    showExercises: 'Mostra esercizi',
    hideExercises: 'Nascondi esercizi',
    noExercises: 'Nessun esercizio aggiunto ancora.',
    exerciseCount: (count: number) => `${count} ${count === 1 ? 'esercizio' : 'esercizi'}`,
  },
  de: {
    title: 'Mein Plan',
    heroEyebrow: 'Aktueller Tag',
    heroBody: 'Waehle unten eine Karte aus, um sie als heutigen Plan zu speichern.',
    heroSelectedEyebrow: 'Fuer Heute Gespeichert',
    heroSelectedBody: 'Dies ist das Workout, das aktuell fuer heute gespeichert ist.',
    heroLockedBody: 'Du hast das heutige Workout bereits begonnen, deshalb ist der heutige Plan gesperrt.',
    heroCompletedBody: 'Das heutige Workout ist als erledigt markiert. Nutze den naechsten Vorschlag, wenn du bereit bist.',
    heroLabelToday: 'Today',
    heroLabelStatus: 'Status',
    heroLabelNext: 'Next',
    heroStatusNoPlan: 'No plan selected',
    heroStatusPicked: 'Scheduled for today',
    heroStatusLocked: 'In progress',
    heroStatusCompleted: 'Completed today',
    heroNextFallback: 'Choose a session to see what is next.',
    heroCtaStartToday: 'Start Today',
    heroCtaContinueToday: 'Continue Today',
    heroCtaViewNext: 'View Next Session',
    heroCtaPickRecommended: 'Use As Today',
    heroCtaBrowse: 'Browse Plan',
    progressTitle: 'Plan Progress',
    progressSummary: (completed: number, total: number) => `${completed} of ${total} sessions completed`,
    progressHint: 'Keep momentum without overloading recovery.',
    agendaTitle: '30-Day Agenda',
    agendaSubtitle: 'Your training timeline with clear today and next states.',
    recommendedReason: 'Optimized for recovery balance.',
    completedReason: 'Logged and recovery updated.',
    lockedReason: 'Unlocks after today\'s session.',
    futureReason: 'Ready when you are.',
    todayReason: 'Set for today.',
    nextUpLabel: 'Next up',
    sectionTitle: 'Wochenplan',
    recommendationTitle: 'Naechste Empfehlung',
    loading: 'Dein Wochenplan wird geladen...',
    empty: 'Fuer diese Woche wurde noch kein Trainingsplan gefunden.',
    error: 'Dein Wochenplan konnte nicht geladen werden.',
    recommendedNextBadge: 'Recommended Next',
    pickedBadge: 'Today',
    completedBadge: 'Completed',
    lockedBadge: 'Locked',
    pickForToday: 'Use as today',
    startMyWorkout: 'Mein Workout Starten',
    planLocked: 'Plan Gesperrt',
    pickedForToday: 'Fuer heute gewaehlt',
    completedForToday: 'Heute erledigt',
    confirmTodayPlanTitle: 'Als heutigen Plan nutzen?',
    confirmTodayPlanBody: (workoutName: string) => `${workoutName} als dein heutiges Workout festlegen?`,
    confirmTodayPlanYes: 'Ja',
    confirmTodayPlanNo: 'Nein',
    planFinishedTitle: 'Plan abgeschlossen',
    planFinishedBody: 'Du hast alle Wochen dieses Plans abgeschlossen. Erstelle einen neuen Plan, um in den kommenden Wochen weiterzutrainieren.',
    createNewPlan: 'Neuen Plan Erstellen',
    exercisesIncluded: 'Uebungen in diesem Workout',
    showExercises: 'Uebungen zeigen',
    hideExercises: 'Uebungen ausblenden',
    noExercises: 'Noch keine Uebungen hinzugefuegt.',
    exerciseCount: (count: number) => `${count} ${count === 1 ? 'Uebung' : 'Uebungen'}`,
  },
  fr: {
    title: 'Mon Plan',
    heroEyebrow: 'Jour actuel',
    heroBody: 'Choisis une carte ci-dessous pour l enregistrer comme plan du jour.',
    heroSelectedEyebrow: 'Enregistre pour aujourd hui',
    heroSelectedBody: 'C est l entrainement actuellement enregistre pour aujourd hui.',
    heroLockedBody: 'Tu as deja commence l entrainement du jour, donc le plan d aujourd hui est verrouille.',
    heroCompletedBody: 'L entrainement du jour est marque comme termine. Utilise la suggestion suivante quand tu es pret.',
    heroLabelToday: 'Today',
    heroLabelStatus: 'Status',
    heroLabelNext: 'Next',
    heroStatusNoPlan: 'No plan selected',
    heroStatusPicked: 'Scheduled for today',
    heroStatusLocked: 'In progress',
    heroStatusCompleted: 'Completed today',
    heroNextFallback: 'Choose a session to see what is next.',
    heroCtaStartToday: 'Start Today',
    heroCtaContinueToday: 'Continue Today',
    heroCtaViewNext: 'View Next Session',
    heroCtaPickRecommended: 'Use As Today',
    heroCtaBrowse: 'Browse Plan',
    progressTitle: 'Plan Progress',
    progressSummary: (completed: number, total: number) => `${completed} of ${total} sessions completed`,
    progressHint: 'Keep momentum without overloading recovery.',
    agendaTitle: '30-Day Agenda',
    agendaSubtitle: 'Your training timeline with clear today and next states.',
    recommendedReason: 'Optimized for recovery balance.',
    completedReason: 'Logged and recovery updated.',
    lockedReason: 'Unlocks after today\'s session.',
    futureReason: 'Ready when you are.',
    todayReason: 'Set for today.',
    nextUpLabel: 'Next up',
    sectionTitle: 'Plan de la semaine',
    recommendationTitle: 'Prochain recommande',
    loading: 'Chargement de ton plan de la semaine...',
    empty: 'Aucun plan d entrainement n a encore ete trouve pour cette semaine.',
    error: 'Impossible de charger ton plan de la semaine.',
    recommendedNextBadge: 'Recommended Next',
    pickedBadge: 'Today',
    completedBadge: 'Completed',
    lockedBadge: 'Locked',
    pickForToday: 'Use as today',
    startMyWorkout: 'Commencer mon entrainement',
    planLocked: 'Plan verrouille',
    pickedForToday: 'Choisi pour aujourd hui',
    completedForToday: 'Termine aujourd hui',
    confirmTodayPlanTitle: 'Utiliser comme plan du jour ?',
    confirmTodayPlanBody: (workoutName: string) => `Definir ${workoutName} comme entrainement du jour ?`,
    confirmTodayPlanYes: 'Oui',
    confirmTodayPlanNo: 'Non',
    planFinishedTitle: 'Plan termine',
    planFinishedBody: 'Tu as termine toutes les semaines de ce plan. Cree un nouveau plan pour continuer a t entrainer les prochaines semaines.',
    createNewPlan: 'Creer un nouveau plan',
    exercisesIncluded: 'Exercices de cet entrainement',
    showExercises: 'Afficher les exercices',
    hideExercises: 'Masquer les exercices',
    noExercises: 'Aucun exercice ajoute pour le moment.',
    exerciseCount: (count: number) => `${count} ${count === 1 ? 'exercice' : 'exercices'}`,
  },
};

const WORKOUT_OVERVIEW_COPY_OVERRIDES: LocalizedLanguageRecord<Partial<typeof COPY.en>> = {
  en: {
    heroLabelToday: 'Today',
    heroLabelStatus: 'Status',
    heroLabelNext: 'Next',
    heroStatusNoPlan: 'No plan selected',
    heroStatusPicked: 'Scheduled for today',
    heroStatusLocked: 'In progress',
    heroStatusCompleted: 'Completed today',
    heroNextFallback: 'Choose a session to see what is next.',
    heroCtaStartToday: 'Start Today',
    heroCtaContinueToday: 'Continue Today',
    heroCtaViewNext: 'View Next Session',
    heroCtaPickRecommended: 'Use As Today',
    heroCtaBrowse: 'Browse Plan',
    progressTitle: 'Plan Progress',
    progressSummary: (completed: number, total: number) => `${completed} of ${total} sessions completed`,
    progressHint: 'Keep momentum without overloading recovery.',
    agendaTitle: '30-Day Agenda',
    agendaSubtitle: 'Your training timeline with clear today and next states.',
    recommendedReason: 'Optimized for recovery balance.',
    completedReason: 'Logged and recovery updated.',
    lockedReason: 'Unlocks after today\'s session.',
    futureReason: 'Ready when you are.',
    todayReason: 'Set for today.',
    nextUpLabel: 'Next up',
    recommendedNextBadge: 'Recommended Next',
    pickedBadge: 'Today',
    completedBadge: 'Completed',
    lockedBadge: 'Locked',
    pickForToday: 'Use as today',
    pickedForToday: 'Picked for today',
    completedForToday: 'Completed today',
  },
  ar: {
    heroLabelToday: 'اليوم',
    heroLabelStatus: 'الحالة',
    heroLabelNext: 'التالي',
    heroStatusNoPlan: 'لا توجد خطة مختارة',
    heroStatusPicked: 'مجدول لليوم',
    heroStatusLocked: 'قيد التنفيذ',
    heroStatusCompleted: 'مكتمل اليوم',
    heroNextFallback: 'اختر حصة لمعرفة التالي.',
    heroCtaStartToday: 'ابدأ اليوم',
    heroCtaContinueToday: 'أكمل اليوم',
    heroCtaViewNext: 'عرض الجلسة التالية',
    heroCtaPickRecommended: 'اجعلها خطة اليوم',
    heroCtaBrowse: 'تصفح الخطة',
    progressTitle: 'تقدم الخطة',
    progressSummary: (completed: number, total: number) => `${completed} من ${total} جلسات مكتملة`,
    progressHint: 'حافظ على الزخم دون إرهاق التعافي.',
    agendaTitle: 'أجندة 30 يوماً',
    agendaSubtitle: 'جدول تدريبك مع وضوح اليوم وما التالي.',
    recommendedReason: 'مُحسّن لتوازن التعافي.',
    completedReason: 'تم تسجيله وتحديث التعافي.',
    lockedReason: 'يفتح بعد جلسة اليوم.',
    futureReason: 'جاهز عندما تكون.',
    todayReason: 'مُعد لليوم.',
    nextUpLabel: 'التالي',
    recommendedNextBadge: 'المقترح التالي',
    pickedBadge: 'اليوم',
    completedBadge: 'مكتمل',
    lockedBadge: 'مقفل',
    pickForToday: 'اخترها لليوم',
    pickedForToday: 'محفوظ لليوم',
    completedForToday: 'مكتمل اليوم',
  },
  it: {
    heroLabelToday: 'Oggi',
    heroLabelStatus: 'Stato',
    heroLabelNext: 'Prossimo',
    heroStatusNoPlan: 'Nessun piano selezionato',
    heroStatusPicked: 'Programmato per oggi',
    heroStatusLocked: 'In corso',
    heroStatusCompleted: 'Completato oggi',
    heroNextFallback: 'Scegli una sessione per vedere la prossima.',
    heroCtaStartToday: 'Inizia oggi',
    heroCtaContinueToday: 'Continua oggi',
    heroCtaViewNext: 'Vedi prossima sessione',
    heroCtaPickRecommended: 'Usa per oggi',
    heroCtaBrowse: 'Sfoglia piano',
    progressTitle: 'Progresso del piano',
    progressHint: 'Mantieni lo slancio senza sovraccaricare il recupero.',
    agendaTitle: 'Agenda di 30 giorni',
    agendaSubtitle: 'La tua timeline di allenamento con stato chiaro di oggi e del prossimo.',
    recommendedReason: 'Ottimizzato per l equilibrio del recupero.',
    completedReason: 'Registrato e recupero aggiornato.',
    lockedReason: 'Si sblocca dopo la sessione di oggi.',
    futureReason: 'Pronto quando lo sei tu.',
    todayReason: 'Impostato per oggi.',
    nextUpLabel: 'Prossimo',
    recommendedNextBadge: 'Prossimo consigliato',
    pickedBadge: 'Oggi',
    completedBadge: 'Completato',
    lockedBadge: 'Bloccato',
    pickForToday: 'Scegli per oggi',
  },
  de: {
    heroLabelToday: 'Heute',
    heroLabelStatus: 'Status',
    heroLabelNext: 'Als Nächstes',
    heroStatusNoPlan: 'Kein Plan ausgewählt',
    heroStatusPicked: 'Für heute geplant',
    heroStatusLocked: 'In Arbeit',
    heroStatusCompleted: 'Heute erledigt',
    heroNextFallback: 'Wähle eine Einheit, um zu sehen, was als Nächstes kommt.',
    heroCtaStartToday: 'Heute starten',
    heroCtaContinueToday: 'Heute fortsetzen',
    heroCtaViewNext: 'Nächste Einheit ansehen',
    heroCtaPickRecommended: 'Für heute nutzen',
    heroCtaBrowse: 'Plan ansehen',
    progressTitle: 'Planfortschritt',
    progressHint: 'Halte den Schwung, ohne die Erholung zu überlasten.',
    agendaTitle: '30-Tage-Plan',
    agendaSubtitle: 'Dein Trainingsverlauf mit klarem Status für heute und als Nächstes.',
    recommendedReason: 'Für die Erholungsbalance optimiert.',
    completedReason: 'Protokolliert und Erholung aktualisiert.',
    lockedReason: 'Wird nach der heutigen Einheit freigeschaltet.',
    futureReason: 'Bereit, wenn du es bist.',
    todayReason: 'Für heute festgelegt.',
    nextUpLabel: 'Als Nächstes',
    recommendedNextBadge: 'Nächste Empfehlung',
    pickedBadge: 'Heute',
    completedBadge: 'Erledigt',
    lockedBadge: 'Gesperrt',
    pickForToday: 'Für heute wählen',
  },
  fr: {
    heroLabelToday: 'Aujourd\'hui',
    heroLabelStatus: 'Statut',
    heroLabelNext: 'Suivant',
    heroStatusNoPlan: 'Aucun plan sélectionné',
    heroStatusPicked: 'Programmé pour aujourd\'hui',
    heroStatusLocked: 'En cours',
    heroStatusCompleted: 'Terminé aujourd\'hui',
    heroNextFallback: 'Choisis une séance pour voir la suivante.',
    heroCtaStartToday: 'Commencer aujourd\'hui',
    heroCtaContinueToday: 'Continuer aujourd\'hui',
    heroCtaViewNext: 'Voir la prochaine séance',
    heroCtaPickRecommended: 'Utiliser pour aujourd\'hui',
    heroCtaBrowse: 'Voir le plan',
    progressTitle: 'Progression du plan',
    progressHint: 'Garde l élan sans surcharger la récupération.',
    agendaTitle: 'Agenda 30 jours',
    agendaSubtitle: 'Ton calendrier d entraînement avec un état clair pour aujourd hui et la suite.',
    recommendedReason: 'Optimisé pour l équilibre de récupération.',
    completedReason: 'Enregistré et récupération mise à jour.',
    lockedReason: 'Se débloque après la séance du jour.',
    futureReason: 'Prêt quand tu l es.',
    todayReason: 'Prévu pour aujourd hui.',
    nextUpLabel: 'Suivant',
    recommendedNextBadge: 'Prochaine suggestion',
    pickedBadge: 'Aujourd\'hui',
    completedBadge: 'Terminé',
    lockedBadge: 'Verrouillé',
    pickForToday: 'Choisir pour aujourd\'hui',
  },
};

const MUSCLE_LABELS: LocalizedLanguageRecord<Record<string, string>> = {
  en: {},
  ar: {
    chest: 'الصدر',
    back: 'الظهر',
    shoulders: 'الأكتاف',
    'front shoulders': 'الأكتاف الأمامية',
    'side shoulders': 'الأكتاف الجانبية',
    'rear shoulders': 'الأكتاف الخلفية',
    triceps: 'الترايسبس',
    biceps: 'البايسبس',
    abs: 'البطن',
    quadriceps: 'الرباعية',
    hamstrings: 'الخلفية',
    calves: 'السمانة',
    forearms: 'الساعد',
    glutes: 'الألوية',
    adductors: 'المقربات',
    general: 'عام',
  },
  it: {
    chest: 'Petto',
    back: 'Schiena',
    shoulders: 'Spalle',
    'front shoulders': 'Spalle anteriori',
    'side shoulders': 'Spalle laterali',
    'rear shoulders': 'Spalle posteriori',
    triceps: 'Tricipiti',
    biceps: 'Bicipiti',
    abs: 'Addome',
    quadriceps: 'Quadricipiti',
    hamstrings: 'Femorali',
    calves: 'Polpacci',
    forearms: 'Avambracci',
    glutes: 'Glutei',
    adductors: 'Adduttori',
    general: 'Generale',
  },
  de: {
    chest: 'Brust',
    back: 'Ruecken',
    shoulders: 'Schultern',
    'front shoulders': 'Vordere Schultern',
    'side shoulders': 'Seitliche Schultern',
    'rear shoulders': 'Hintere Schultern',
    triceps: 'Trizeps',
    biceps: 'Bizeps',
    abs: 'Bauch',
    quadriceps: 'Quadrizeps',
    hamstrings: 'Beinbeuger',
    calves: 'Waden',
    forearms: 'Unterarme',
    glutes: 'Gesaess',
    adductors: 'Adduktoren',
    general: 'Allgemein',
  },
  fr: {
    chest: 'Poitrine',
    back: 'Dos',
    shoulders: 'Epaules',
    'front shoulders': 'Epaules avant',
    'side shoulders': 'Epaules laterales',
    'rear shoulders': 'Epaules arriere',
    triceps: 'Triceps',
    biceps: 'Biceps',
    abs: 'Abdos',
    quadriceps: 'Quadriceps',
    hamstrings: 'Ischio-jambiers',
    calves: 'Mollets',
    forearms: 'Avant-bras',
    glutes: 'Fessiers',
    adductors: 'Adducteurs',
    general: 'General',
  },
};

const toTitleCase = (value: string) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const OVERVIEW_LOWER_BODY_MUSCLES = new Set(['Quadriceps', 'Hamstrings', 'Glutes', 'Calves', 'Adductors', 'Tibialis', 'Legs']);

const toOverviewMuscleGroup = (muscle: string) => {
  const canonical = toTitleCase(muscle);
  if (OVERVIEW_LOWER_BODY_MUSCLES.has(canonical)) return 'Legs';
  if (canonical === 'Lats' || canonical === 'Traps' || canonical.toLowerCase().includes('back')) return 'Back';
  return canonical;
};

const resolveOverviewMusclePriority = (workoutText: string) => {
  const normalized = String(workoutText || '').trim().toLowerCase();
  const isLegDay = /\b(leg|legs|lower|quad|hamstring|glute|calf|calves)\b/.test(normalized)
    || normalized.includes('lower body');
  const isBackDay = /\b(back|pull|lat|lats|row|pulldown|pull-up|pull up)\b/.test(normalized);

  if (isLegDay) return ['Legs', 'Back'];
  if (isBackDay) return ['Back', 'Legs'];
  return [];
};

const isGirlsStyleValue = (value: unknown) => {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'woman' || normalized === 'female' || normalized === 'f' || normalized === 'girl' || normalized === 'girls' || normalized === 'femme';
};

const safeParseStoredJson = (key: string) => {
  try {
    const rawValue = localStorage.getItem(key);
    return rawValue ? JSON.parse(rawValue) : null;
  } catch {
    return null;
  }
};

const readStoredStyleGender = () => {
  if (typeof window === 'undefined') return '';
  return String(localStorage.getItem('appStyleGender') || '').trim().toLowerCase();
};

const shouldUseGirlsTheme = () => {
  if (typeof window === 'undefined') return false;
  const user = safeParseStoredJson('appUser') || safeParseStoredJson('user');
  const profile = safeParseStoredJson('onboardingProfile');
  const explicitGender = String(user?.gender || profile?.gender || '').trim().toLowerCase();
  if (explicitGender === 'man' || explicitGender === 'male' || explicitGender === 'm') return false;
  const styleGender = readStoredStyleGender();
  if (styleGender) return isGirlsStyleValue(styleGender);
  return isGirlsStyleValue(user?.gender) || isGirlsStyleValue(profile?.gender) || profile?.onboardingTheme === 'girls';
};

export function WorkoutOverviewScreen({
  onBack,
  onSelectWorkout,
  onPickWorkoutForToday,
  onOpenNewPlanFlow,
  currentDayLabel,
  workouts,
  selectedTodayWorkoutName,
  selectedTodayWorkoutDayLabel,
  hasTodaySelection = false,
  isTodaySelectionCompleted = false,
  isTodayPlanLocked = false,
  isPlanCompleted = false,
  recommendedWorkout = null,
  userProgram,
  assignmentHistory = [],
  loading = false,
  error = null,
}: WorkoutOverviewScreenProps) {
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [pendingTodayWorkoutKey, setPendingTodayWorkoutKey] = useState<string | null>(null);
  const [anatomyModalTarget, setAnatomyModalTarget] = useState<string | null>(null);
  const [styleGender, setStyleGender] = useState(() => readStoredStyleGender());

  useEffect(() => {
    setLanguage(getActiveLanguage());

    const handleLanguageChanged = () => {
      setLanguage(getActiveLanguage());
    };

    window.addEventListener('app-language-changed', handleLanguageChanged);
    window.addEventListener('storage', handleLanguageChanged);
    return () => {
      window.removeEventListener('app-language-changed', handleLanguageChanged);
      window.removeEventListener('storage', handleLanguageChanged);
    };
  }, []);

  useEffect(() => {
    const handleThemeChanged = () => {
      setStyleGender(readStoredStyleGender());
    };

    window.addEventListener('repset:app-style-gender-changed', handleThemeChanged);
    window.addEventListener('repset:stored-user-changed', handleThemeChanged);
    window.addEventListener('storage', handleThemeChanged);
    return () => {
      window.removeEventListener('repset:app-style-gender-changed', handleThemeChanged);
      window.removeEventListener('repset:stored-user-changed', handleThemeChanged);
      window.removeEventListener('storage', handleThemeChanged);
    };
  }, []);

  const copy = useMemo(() => {
    const fallbackCopy = normalizeLocalizedValue(LOCALIZED_COPY.en);
    const localizedCopy = normalizeLocalizedValue(LOCALIZED_COPY[language] || LOCALIZED_COPY.en);
    const overrideCopy = normalizeLocalizedValue(WORKOUT_OVERVIEW_COPY_OVERRIDES[language] || {});
    return {
      ...fallbackCopy,
      ...localizedCopy,
      ...overrideCopy,
    };
  }, [language]);
  const isArabic = language === 'ar';
  const isGirlsTheme = useMemo(() => shouldUseGirlsTheme(), [styleGender]);
  const localizedMuscleLabels = useMemo(
    () => normalizeLocalizedValue(MUSCLE_LABELS[language] || {}),
    [language],
  );

  const localizeDay = useCallback((value: string) => {
    return formatWorkoutDayLabel(value, value, language);
  }, [language]);

  const localizeWorkoutText = useCallback((value: string) => {
    return translateProgramText(value, language);
  }, [language]);

  const localizeMuscle = useCallback((value: string) => {
    const normalized = String(value || '').trim().toLowerCase();
    return localizedMuscleLabels[normalized] || value;
  }, [localizedMuscleLabels]);

  const selectableWorkouts = useMemo(
    () => workouts.filter((workout) => Number(workout.exerciseCount || 0) > 0),
    [workouts],
  );
  const latestAssignmentByWorkoutKey = useMemo(() => {
    const entries = Array.isArray(assignmentHistory) ? assignmentHistory : [];
    const latestByKey = new Map<string, WorkoutAssignmentHistoryEntry>();

    entries.forEach((entry) => {
      const workoutKey = String(entry?.workoutKey || '').trim();
      if (!workoutKey) return;

      const previousEntry = latestByKey.get(workoutKey);
      if (!previousEntry) {
        latestByKey.set(workoutKey, entry);
        return;
      }

      const nextDateKey = String(entry?.dateKey || '').trim();
      const previousDateKey = String(previousEntry?.dateKey || '').trim();
      const nextCompletedAt = String(entry?.completedAt || '').trim();
      const previousCompletedAt = String(previousEntry?.completedAt || '').trim();

      if (
        nextDateKey > previousDateKey
        || (nextDateKey === previousDateKey && nextCompletedAt > previousCompletedAt)
      ) {
        latestByKey.set(workoutKey, entry);
      }
    });

    return latestByKey;
  }, [assignmentHistory]);
  const premiumConfig = useMemo(() => getActiveT2PremiumConfig(userProgram), [userProgram]);
  const heroTitle = hasTodaySelection
    ? localizeWorkoutText(String(selectedTodayWorkoutName || '').trim()) || localizeDay(selectedTodayWorkoutDayLabel || currentDayLabel)
    : localizeDay(currentDayLabel);
  const heroSupportLine = hasTodaySelection
    ? (isTodaySelectionCompleted
        ? copy.heroCompletedBody
        : isTodayPlanLocked
          ? copy.heroLockedBody
          : copy.heroSelectedBody)
    : copy.heroBody;

  const cards = useMemo(() => {
    const mappedCards = selectableWorkouts.map((workout) => ({
      ...workout,
      isCompleted: workout.isCompletedToday || Boolean(latestAssignmentByWorkoutKey.get(workout.key)?.completed),
      premiumMeta: premiumConfig
        ? buildT2PremiumCardMeta({
            language,
            workoutName: workout.workoutName,
            exerciseCount: workout.exerciseCount,
            isPickedForToday: workout.isPickedForToday,
            isRecommendedNext: workout.isRecommendedNext,
          })
        : null,
      localizedWorkoutName: localizeWorkoutText(workout.workoutName),
      localizedMuscles: (resolveOverviewMusclePriority(`${workout.dayLabel || ''} ${workout.workoutName || ''}`).length
        ? resolveOverviewMusclePriority(`${workout.dayLabel || ''} ${workout.workoutName || ''}`)
        : [...new Set(workout.targetMuscles.map((entry) => toOverviewMuscleGroup(entry)))].slice(0, 3)
      ).map((entry) => {
        const label = localizeMuscle(entry);
        return {
          label,
          sourceName: entry,
        };
      }),
    }));

    return mappedCards.sort((firstCard, secondCard) => {
      if (firstCard.isPickedForToday === secondCard.isPickedForToday) {
        return 0;
      }

      return firstCard.isPickedForToday ? -1 : 1;
    });
  }, [language, latestAssignmentByWorkoutKey, localizeMuscle, localizeWorkoutText, premiumConfig, selectableWorkouts]);
  const todayCard = useMemo(
    () => cards.find((workout) => workout.isPickedForToday) || null,
    [cards],
  );
  const recommendedCard = useMemo(
    () => cards.find((workout) => workout.isRecommendedNext) || null,
    [cards],
  );
  const pendingTodayWorkout = useMemo(
    () => cards.find((workout) => workout.key === pendingTodayWorkoutKey) || null,
    [cards, pendingTodayWorkoutKey],
  );
  const requestPickWorkoutForToday = useCallback((workoutKey: string) => {
    const workout = cards.find((entry) => entry.key === workoutKey);
    if (!workout || workout.isPickedForToday || workout.isCompleted) {
      onPickWorkoutForToday(workoutKey);
      return;
    }

    setPendingTodayWorkoutKey(workoutKey);
  }, [cards, onPickWorkoutForToday]);
  const cancelPickWorkoutForToday = useCallback(() => {
    setPendingTodayWorkoutKey(null);
  }, []);
  const confirmPickWorkoutForToday = useCallback(() => {
    if (!pendingTodayWorkoutKey) return;
    const workoutKey = pendingTodayWorkoutKey;
    playMyPlanSound();
    setPendingTodayWorkoutKey(null);
    onPickWorkoutForToday(workoutKey);
  }, [onPickWorkoutForToday, pendingTodayWorkoutKey]);
  const nextRecommendation = useMemo(() => {
    if (recommendedCard) {
      return {
        title: localizeWorkoutText(recommendedCard.workoutName),
        dayLabel: localizeDay(recommendedCard.dayLabel),
      };
    }
    if (recommendedWorkout) {
      return {
        title: localizeWorkoutText(recommendedWorkout.workoutName),
        dayLabel: localizeDay(recommendedWorkout.dayLabel),
      };
    }
    return null;
  }, [localizeDay, localizeWorkoutText, recommendedCard, recommendedWorkout]);
  const heroStatus = isTodaySelectionCompleted
    ? copy.heroStatusCompleted
    : isTodayPlanLocked
      ? copy.heroStatusLocked
      : hasTodaySelection
        ? copy.heroStatusPicked
        : copy.heroStatusNoPlan;
  const heroStatusTone = isTodaySelectionCompleted
    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
    : isTodayPlanLocked
      ? 'border-rose-400/30 bg-rose-500/10 text-rose-200'
      : hasTodaySelection
        ? 'border-accent/30 bg-accent/15 text-accent'
        : 'border-white/15 bg-white/5 text-text-secondary';
  const completedCount = useMemo(
    () => cards.filter((workout) => workout.isCompleted).length,
    [cards],
  );
  const progressRatio = cards.length > 0 ? Math.min(1, completedCount / cards.length) : 0;
  const primaryAction = useMemo(() => {
    if (todayCard && !isTodaySelectionCompleted) {
      return {
        label: isTodayPlanLocked ? copy.heroCtaContinueToday : copy.heroCtaStartToday,
        onClick: () => onSelectWorkout(todayCard.key),
        tone: 'primary',
      };
    }
    if (recommendedCard) {
      if (!hasTodaySelection && !isTodayPlanLocked) {
        return {
          label: copy.heroCtaPickRecommended,
          onClick: () => requestPickWorkoutForToday(recommendedCard.key),
          tone: 'primary',
        };
      }
      return {
        label: copy.heroCtaViewNext,
        onClick: () => onSelectWorkout(recommendedCard.key),
        tone: 'secondary',
      };
    }
    if (cards.length > 0) {
      return {
        label: copy.heroCtaBrowse,
        onClick: () => onSelectWorkout(cards[0].key),
        tone: 'secondary',
      };
    }
    return null;
  }, [
    cards,
    copy.heroCtaBrowse,
    copy.heroCtaContinueToday,
    copy.heroCtaPickRecommended,
    copy.heroCtaStartToday,
    copy.heroCtaViewNext,
    hasTodaySelection,
    isTodayPlanLocked,
    isTodaySelectionCompleted,
    onSelectWorkout,
    recommendedCard,
    requestPickWorkoutForToday,
    todayCard,
  ]);
  const pageClassName = isGirlsTheme
    ? 'flex-1 flex flex-col h-full overflow-y-auto pb-24 bg-[radial-gradient(circle_at_top_left,rgba(249,178,215,0.22),transparent_34%),radial-gradient(circle_at_85%_8%,rgba(207,236,243,0.34),transparent_32%),linear-gradient(180deg,#FFF5F5_0%,#F7D6D0_52%,#FFF5F5_100%)] text-[#4A4A4A] [&_h1]:text-[#4A4A4A]'
    : 'flex-1 flex flex-col h-full bg-background overflow-y-auto pb-24';
  const sectionTitleClassName = isGirlsTheme
    ? 'text-sm font-semibold uppercase tracking-[0.14em] text-[#795E67]'
    : 'text-sm font-semibold uppercase tracking-[0.14em] text-text-secondary';
  const loadingCardClassName = isGirlsTheme
    ? 'rounded-2xl border border-[#E2B4BD]/45 bg-white/70 p-6 shadow-[0_12px_28px_rgba(226,180,189,0.12)]'
    : 'rounded-2xl border border-white/10 bg-card/60 p-6';
  const emptyCardClassName = isGirlsTheme
    ? 'rounded-2xl border border-[#E2B4BD]/45 bg-white/70 px-4 py-5 text-sm text-[#795E67] shadow-[0_12px_28px_rgba(226,180,189,0.12)]'
    : 'rounded-2xl border border-white/10 bg-card/60 px-4 py-5 text-sm text-text-secondary';

  return (
    <div className={pageClassName}>
      <div className="px-4 sm:px-6 pt-4 space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className={sectionTitleClassName}>
              {copy.sectionTitle}
            </div>
          </div>

          {loading && (
            <div className={loadingCardClassName}>
              <div className="flex min-h-[160px] items-center justify-center">
                <div className="relative flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                  <div
                    className="h-14 w-14 animate-spin rounded-full border-[6px] border-white/10 border-b-transparent border-l-transparent border-r-[#5b61ff] border-t-[#a8afff]"
                    aria-label={copy.loading}
                    role="status"
                  />
                </div>
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-5 text-sm text-rose-200">
              {error || copy.error}
            </div>
          )}

          {!loading && !error && !isPlanCompleted && cards.length === 0 && (
            <div className={emptyCardClassName}>
              {copy.empty}
            </div>
          )}

          {!loading && !error && isPlanCompleted && (
            <div className={`rounded-[1.6rem] border p-5 ${isGirlsTheme ? 'border-[#E2B4BD]/45 bg-white/70 shadow-[0_12px_28px_rgba(226,180,189,0.12)]' : 'border-accent/30 bg-accent/10'} ${isArabic ? 'text-right' : 'text-left'}`}>
              <div className={`text-base font-semibold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>{copy.planFinishedTitle}</div>
              <div className={`mt-2 text-sm ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>
                {copy.planFinishedBody}
              </div>
              {onOpenNewPlanFlow && (
                <div className={`mt-4 flex ${isArabic ? 'justify-start' : 'justify-end'}`}>
                  <button
                    type="button"
                    onClick={onOpenNewPlanFlow}
                    className={`font-marker inline-flex min-w-[12rem] items-center justify-center rounded-full border px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${isGirlsTheme ? 'border-[#E2B4BD]/55 bg-[#F9B2D7] text-[#4A4A4A] hover:bg-[#E2B4BD]' : 'border-accent/30 bg-accent text-black hover:bg-[#aee600]'}`}
                  >
                    {copy.createNewPlan}
                  </button>
                </div>
              )}
            </div>
          )}

          {!loading && !error && !isPlanCompleted && cards.length > 0 && (
            <div className="space-y-3">
              {cards.map((workout, index) => {
                const isCompleted = !!workout.isCompleted;
                const isLockedForSelection = isTodayPlanLocked && hasTodaySelection && !workout.isPickedForToday;
                const cardState = isCompleted
                  ? 'completed'
                  : workout.isPickedForToday
                    ? 'today'
                    : workout.isRecommendedNext
                      ? 'recommended'
                      : isLockedForSelection
                        ? 'locked'
                        : 'future';
                const stateBadge = cardState === 'completed'
                  ? copy.completedBadge
                  : cardState === 'today'
                    ? copy.pickedBadge
                    : cardState === 'recommended'
                      ? copy.recommendedNextBadge
                      : cardState === 'locked'
                        ? copy.lockedBadge
                        : null;
                const stateReason = cardState === 'completed'
                  ? copy.completedReason
                  : cardState === 'recommended'
                    ? copy.recommendedReason
                    : cardState === 'locked'
                      ? copy.lockedReason
                      : cardState === 'today'
                        ? copy.todayReason
                        : copy.futureReason;
                const detailLine = workout.premiumMeta?.insight || stateReason;
                const cardTone = isGirlsTheme
                  ? cardState === 'completed'
                    ? 'border-emerald-300/40 bg-emerald-50/70 hover:border-emerald-300/60'
                    : cardState === 'today'
                      ? 'border-[#F9B2D7]/65 bg-white/78 shadow-[0_12px_30px_rgba(249,178,215,0.18)]'
                      : cardState === 'recommended'
                        ? 'border-[#F9B2D7]/75 bg-white/82 shadow-[0_14px_34px_rgba(249,178,215,0.22)]'
                        : cardState === 'locked'
                          ? 'border-[#E2B4BD]/30 bg-white/45'
                          : 'border-[#E2B4BD]/45 bg-white/70 hover:border-[#F9B2D7]/70 hover:bg-white/85'
                  : cardState === 'completed'
                    ? 'border-emerald-500/25 bg-emerald-500/[0.06] hover:border-emerald-400/35'
                    : cardState === 'today'
                      ? 'border-accent/35 bg-accent/10 shadow-[0_8px_20px_rgba(0,0,0,0.22)]'
                      : cardState === 'recommended'
                        ? 'border-accent/45 bg-accent/14 shadow-[0_10px_24px_rgba(0,0,0,0.24)]'
                        : cardState === 'locked'
                          ? 'border-white/8 bg-white/[0.04]'
                          : 'border-white/10 bg-card/60 hover:border-accent/20 hover:bg-card/75';
                const isPrimaryAction = cardState === 'today' || cardState === 'recommended';

                return (
                <div
                  key={workout.key}
                  data-coachmark-target={index === 0 ? 'my_plan_first_week_card' : undefined}
                  className={`relative w-full overflow-hidden rounded-[1.6rem] border p-4 transition-colors ${cardTone} ${isArabic ? 'text-right' : 'text-left'}`}
                  dir={isArabic ? 'rtl' : 'ltr'}
                >
                  {!isGirlsTheme && <div className={HOME_CARD_OVERLAY_CLASS} aria-hidden="true" />}
                  <button
                    type="button"
                    onClick={() => onSelectWorkout(workout.key)}
                    className="relative z-10 w-full text-inherit"
                    aria-label={localizeWorkoutText(workout.premiumMeta?.displayTitle || workout.workoutName)}
                  >
                    <div className={`flex items-start justify-between gap-3 ${isArabic ? 'flex-row-reverse' : ''}`}>
                      <div className={`flex items-start gap-3 min-w-0 ${isArabic ? 'flex-row-reverse' : ''}`}>
                        <div className="min-w-0 flex-1">
                          {workout.premiumMeta?.weekLabel && (
                            <div className={`mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] ${isGirlsTheme ? 'text-[#A87884]' : 'text-text-tertiary'} ${isArabic ? 'flex-row-reverse' : ''}`}>
                              <span className={`rounded-full border px-2.5 py-1 ${isGirlsTheme ? 'border-[#E2B4BD]/45 bg-white/65 text-[#795E67]' : 'border-white/10 bg-white/5 text-text-secondary'}`}>
                                {workout.premiumMeta.weekLabel}
                              </span>
                              <span className={`rounded-full border px-2.5 py-1 ${isGirlsTheme ? 'border-[#F9B2D7]/45 bg-[#F9B2D7]/24 text-[#795E67]' : 'border-accent/15 bg-accent/10 text-accent'}`}>
                                {workout.premiumMeta.intensityLabel}
                              </span>
                            </div>
                          )}
                          <div className={`flex items-center justify-between gap-2 ${isArabic ? 'flex-row-reverse' : ''}`}>
                            <div className={`truncate text-base font-semibold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>
                              {localizeWorkoutText(workout.premiumMeta?.displayTitle || workout.localizedWorkoutName || workout.workoutName)}
                            </div>
                            <div className={`text-[10px] uppercase tracking-[0.18em] ${isGirlsTheme ? 'text-[#A87884]' : 'text-text-tertiary'}`}>
                              {localizeDay(workout.dayLabel)}
                            </div>
                          </div>
                          <div className={`mt-1 text-xs ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>
                            {workout.premiumMeta
                              ? `${copy.exerciseCount(workout.exerciseCount)} • ${workout.premiumMeta.durationLabel}`
                              : copy.exerciseCount(workout.exerciseCount)}
                          </div>
                          <div className={`mt-2 text-[11px] leading-relaxed ${isGirlsTheme ? 'text-[#A87884]' : 'text-text-tertiary'}`}>
                            {detailLine}
                          </div>
                        </div>
                      </div>

                      <div className={`flex items-center gap-2 ${isArabic ? 'flex-row-reverse' : ''}`}>
                        {stateBadge && (
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                            isGirlsTheme
                              ? cardState === 'completed'
                                ? 'bg-emerald-100 text-emerald-700'
                                : cardState === 'recommended' || cardState === 'today'
                                  ? 'bg-[#F9B2D7]/32 text-[#795E67]'
                                  : 'bg-white/65 text-[#A87884]'
                              : cardState === 'completed'
                                ? 'bg-emerald-500/15 text-emerald-200'
                                : cardState === 'recommended' || cardState === 'today'
                                  ? 'bg-accent/15 text-accent'
                                  : 'bg-white/10 text-text-tertiary'
                          }`}>
                            {stateBadge}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  {workout.localizedMuscles.length > 0 && (
                    <div className={`relative z-10 mt-3 flex flex-wrap items-center gap-3 ${isArabic ? 'justify-end' : 'justify-start'}`}>
                      {workout.localizedMuscles.map((muscle) => {
                        const lookup = muscle.sourceName || muscle.label;
                        const canInspect = Boolean(resolveMuscleAnatomyTarget(lookup));
                        return canInspect ? (
                          <button
                            key={`${workout.key}-${muscle.label}`}
                            type="button"
                            onClick={() => setAnatomyModalTarget(lookup)}
                            aria-label={`${muscle.label} - ${getAnatomyCopy(language).anatomyBtn}`}
                            className="group relative rounded-xl transition-transform hover:scale-[1.03] focus:outline-none"
                          >
                            <MuscleSvgBadge
                              muscle={muscle}
                              align={isArabic ? 'right' : 'left'}
                              themeVariant={isGirlsTheme ? 'girls' : 'default'}
                            />
                            <span className={`pointer-events-none absolute right-1.5 top-1.5 rounded-full border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider shadow-sm ${
                              isGirlsTheme
                                ? 'border-[#E2B4BD] bg-white/95 text-[#795E67]'
                                : 'border-accent/45 bg-[#0B121B]/90 text-accent'
                            }`}>
                              3D
                            </span>
                          </button>
                        ) : (
                          <MuscleSvgBadge
                            key={`${workout.key}-${muscle.label}`}
                            muscle={muscle}
                            align={isArabic ? 'right' : 'left'}
                            themeVariant={isGirlsTheme ? 'girls' : 'default'}
                          />
                        );
                      })}
                    </div>
                  )}
                  {cardState === 'completed' && workout.isCompletedToday && recommendedCard && (
                    <div className={`relative z-10 mt-3 rounded-xl border px-3 py-2 text-[11px] ${isGirlsTheme ? 'border-[#E2B4BD]/35 bg-white/60 text-[#795E67]' : 'border-white/10 bg-white/5 text-text-secondary'} ${isArabic ? 'text-right' : 'text-left'}`}>
                      <span className={`mr-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${isGirlsTheme ? 'text-[#A87884]' : 'text-text-tertiary'}`}>
                        {copy.nextUpLabel}
                      </span>
                      {localizeWorkoutText(recommendedCard.workoutName)}
                    </div>
                  )}

                  <div className={`relative z-10 mt-4 flex ${isArabic ? 'justify-start' : 'justify-end'}`}>
                    <button
                      type="button"
                      data-coachmark-target={index === 0 ? 'my_plan_first_action_button' : undefined}
                      onClick={() => {
                        if (isCompleted || isLockedForSelection) {
                          return;
                        }

                        if (workout.isPickedForToday) {
                          onSelectWorkout(workout.key);
                          return;
                        }

                        requestPickWorkoutForToday(workout.key);
                      }}
                      disabled={isCompleted || isLockedForSelection}
                      className={`font-electrolize inline-flex min-w-[10.5rem] items-center justify-center rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                        isGirlsTheme
                          ? isCompleted
                            ? 'cursor-default border-emerald-300/55 bg-emerald-50/80 text-emerald-700'
                            : isLockedForSelection
                              ? 'cursor-not-allowed border-[#E2B4BD]/30 bg-white/45 text-[#A87884]'
                              : isPrimaryAction
                                ? 'border-[#E2B4BD]/55 bg-[#F9B2D7] text-[#4A4A4A] hover:bg-[#E2B4BD]'
                                : 'border-[#E2B4BD]/45 bg-white/65 text-[#795E67] hover:border-[#F9B2D7]/70 hover:bg-[#F9B2D7]/20'
                          : isCompleted
                            ? 'cursor-default border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
                            : isLockedForSelection
                              ? 'cursor-not-allowed border-white/10 bg-white/5 text-text-tertiary'
                              : isPrimaryAction
                                ? 'border-accent/30 bg-accent text-black hover:bg-[#aee600]'
                                : 'border-accent/30 bg-accent/20 text-text-primary hover:bg-accent/25'
                      }`}
                    >
                      {isCompleted
                        ? (workout.isCompletedToday ? copy.completedForToday : copy.completedBadge)
                        : workout.isPickedForToday
                          ? copy.startMyWorkout
                          : isLockedForSelection
                            ? copy.planLocked
                            : copy.pickForToday}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {pendingTodayWorkout && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] pt-6 backdrop-blur-sm sm:items-center sm:pb-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-today-plan-title"
          onClick={cancelPickWorkoutForToday}
        >
          <div
            className={`w-full max-w-sm rounded-t-[2rem] border p-5 shadow-2xl sm:rounded-[2rem] ${isGirlsTheme ? 'border-[#E2B4BD]/45 bg-[#FFF5F5] text-[#4A4A4A]' : 'border-white/10 bg-card text-text-primary'} ${isArabic ? 'text-right' : 'text-left'}`}
            dir={isArabic ? 'rtl' : 'ltr'}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={`flex items-start gap-3 ${isArabic ? 'flex-row-reverse' : ''}`}>
              <div className="min-w-0 flex-1">
                <h3 id="confirm-today-plan-title" className={`text-base font-semibold ${isGirlsTheme ? 'text-[#4A4A4A]' : 'text-white'}`}>
                  {copy.confirmTodayPlanTitle}
                </h3>
                <p className={`mt-2 text-sm leading-6 ${isGirlsTheme ? 'text-[#795E67]' : 'text-text-secondary'}`}>
                  {copy.confirmTodayPlanBody(localizeWorkoutText(pendingTodayWorkout.premiumMeta?.displayTitle || pendingTodayWorkout.localizedWorkoutName || pendingTodayWorkout.workoutName))}
                </p>
              </div>
            </div>

            <div className={`mt-5 grid grid-cols-2 gap-3 ${isArabic ? 'direction-rtl' : ''}`}>
              <button
                type="button"
                onClick={cancelPickWorkoutForToday}
                className={`min-h-12 rounded-full border px-4 py-3 text-sm font-semibold transition-colors active:scale-[0.98] ${isGirlsTheme ? 'border-[#E2B4BD]/45 bg-white/70 text-[#795E67] hover:bg-white' : 'border-white/10 bg-white/5 text-text-primary hover:bg-white/10'}`}
              >
                {copy.confirmTodayPlanNo}
              </button>
              <button
                type="button"
                onClick={confirmPickWorkoutForToday}
                className={`min-h-12 rounded-full border px-4 py-3 text-sm font-semibold transition-colors active:scale-[0.98] ${isGirlsTheme ? 'border-[#E2B4BD]/55 bg-[#F9B2D7] text-[#4A4A4A] hover:bg-[#E2B4BD]' : 'border-accent/30 bg-accent text-black hover:bg-[#aee600]'}`}
              >
                {copy.confirmTodayPlanYes}
              </button>
            </div>
          </div>
        </div>
      )}

      <IsolatedMuscleModal
        isOpen={Boolean(anatomyModalTarget)}
        targetName={anatomyModalTarget}
        onClose={() => setAnatomyModalTarget(null)}
        language={language}
        isGirlsTheme={isGirlsTheme}
      />
    </div>
  );
}
