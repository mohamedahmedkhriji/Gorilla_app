import { type BodyMapMuscle } from './muscle-map';
import { type AppLanguage } from '../services/language';

export type AnatomySkeletonKind =
  | 'shoulder_arm'
  | 'forearm_hand'
  | 'torso_front'
  | 'torso_back'
  | 'pelvis_thigh'
  | 'lower_leg';

export type LocalizedText = Record<AppLanguage, string>;

export type MuscleCurveSpec = {
  id: string;
  hex: string;
  points: Array<[number, number, number]>;
  /** Peak transverse radius (width in bone-local units) */
  radiusX: number;
  /** Peak anteroposterior thickness */
  radiusZ: number;
  /** Offset along tendon blend: true = tendon caps both ends; 'fascia' = white fibrous band */
  materialKind?: 'muscle' | 'tendon';
  /** Center of belly along [0..1] curve parameter (default 0.5) */
  bellyCenter?: number;
};

export type MuscleSubPartSpec = {
  id: string;
  hex: string;
  name: LocalizedText;
  origin: LocalizedText;
  insertion: LocalizedText;
  action: LocalizedText;
  /** One or more 3D sculpted bellies forming this anatomical sub-part */
  meshes: MuscleCurveSpec[];
};

export type MuscleAnatomySpec = {
  muscle: BodyMapMuscle;
  skeleton: AnatomySkeletonKind;
  defaultFace: 'front' | 'back';
  subParts: MuscleSubPartSpec[];
};

const t = (en: string, ar: string, it: string, fr: string, de: string): LocalizedText => ({
  en,
  ar,
  it,
  fr,
  de,
});

export const MUSCLE_ANATOMY_SPECS: Record<BodyMapMuscle, MuscleAnatomySpec> = {
  biceps: {
    muscle: 'biceps',
    skeleton: 'shoulder_arm',
    defaultFace: 'front',
    subParts: [
      {
        id: 'biceps_long_head',
        hex: '#34C759',
        name: t('Biceps Brachii — Long Head', 'العضلة ذات الرأسين — الرأس الطويل', 'Bicipite Brachiale — Capo Lungo', 'Biceps Brachial — Chef Long', 'Bizeps — Langer Kopf'),
        origin: t('Supraglenoid tubercle of scapula', 'الحديبة فوق الحقانية للوح الكتف', 'Tubercolo sopraglenoideo della scapola', 'Tubercule supraglenoidien', 'Tuberculum supraglenoidale'),
        insertion: t('Radial tuberosity & bicipital aponeurosis', 'الحدبة الكعبرية', 'Tuberosita radiale', 'Tuberosite radiale', 'Tuberositas radii'),
        action: t('Elbow flexion & forearm supination', 'ثني المرفق وبسط الساعد للأعلى', 'Flessione gomito e supinazione', 'Flexion du coude et supination', 'Ellbogenbeugung & Supination'),
        meshes: [
          {
            id: 'long_head_belly',
            hex: '#34C759',
            points: [[-0.08, 0.42, 0.04], [-0.14, 0.44, 0.13], [-0.13, 0.12, 0.17], [-0.10, -0.25, 0.16], [-0.07, -0.58, 0.07]],
            radiusX: 0.095,
            radiusZ: 0.075,
            bellyCenter: 0.54,
          },
        ],
      },
      {
        id: 'biceps_short_head',
        hex: '#22C55E',
        name: t('Biceps Brachii — Short Head', 'العضلة ذات الرأسين — الرأس القصير', 'Bicipite Brachiale — Capo Breve', 'Biceps Brachial — Chef Court', 'Bizeps — Kurzer Kopf'),
        origin: t('Coracoid process of scapula', 'الناتئ الغرابي للوح الكتف', 'Processo coracoideo della scapola', 'Processus coracoide', 'Processus coracoideus'),
        insertion: t('Radial tuberosity', 'الحدبة الكعبرية', 'Tuberosita radiale', 'Tuberosite radiale', 'Tuberositas radii'),
        action: t('Elbow flexion & shoulder flexion assist', 'ثني المرفق والمساعدة في رفع الذراع', 'Flessione gomito e spalla', 'Flexion du coude et de l epaule', 'Ellbogen- & Schulterbeugung'),
        meshes: [
          {
            id: 'short_head_belly',
            hex: '#22C55E',
            points: [[0.14, 0.41, 0.13], [0.06, 0.18, 0.18], [-0.02, -0.22, 0.17], [-0.05, -0.57, 0.08]],
            radiusX: 0.09,
            radiusZ: 0.07,
            bellyCenter: 0.48,
          },
        ],
      },
      {
        id: 'brachialis',
        hex: '#E05D44',
        name: t('Brachialis', 'العضلة العضدية', 'Brachiale', 'Brachial anterieur', 'Musculus brachialis'),
        origin: t('Distal anterior humerus', 'الجزء السفلي الأمامي لعظم العضد', 'Omero distale anteriore', 'Humerus anterieur distal', 'Distaler vorderer Humerus'),
        insertion: t('Coronoid process & tuberosity of ulna', 'الزند (الناتئ المنقاري)', 'Tuberosita dell ulna', 'Tuberosite ulnaire', 'Tuberositas ulnae'),
        action: t('Pure strong elbow flexor in all grips', 'ثاني المرفق الأساسي في جميع القبضات', 'Flessore puro del gomito', 'Flechisseur pur du coude', 'Reiner starker Ellbogenbeuger'),
        meshes: [
          {
            id: 'brachialis_belly',
            hex: '#E05D44',
            points: [[0.0, 0.08, 0.09], [-0.01, -0.22, 0.11], [-0.01, -0.45, 0.10], [0.02, -0.64, 0.03]],
            radiusX: 0.105,
            radiusZ: 0.068,
            bellyCenter: 0.48,
          },
        ],
      },
      {
        id: 'coracobrachialis',
        hex: '#F59E0B',
        name: t('Coracobrachialis', 'الغرابية العضدية', 'Coracobrachiale', 'Coracobrachial', 'Coracobrachialis'),
        origin: t('Apex of coracoid process', 'قمة الناتئ الغرابي', 'Apice della coracoide', 'Apex du processus coracoide', 'Spitze des Coracoids'),
        insertion: t('Medial mid-shaft of humerus', 'منتصف الجهة الإنسية للعضد', 'Diafisi mediale dell omero', 'Diaphyse mediale humerale', 'Mittlerer medialer Humerus'),
        action: t('Shoulder flexion & adduction', 'تثبيت وثني وتقريب الكتف', 'Adduzione e flessione spalla', 'Adduction et flexion de l epaule', 'Schulteradduktion & Beugung'),
        meshes: [
          {
            id: 'coracobrachialis_belly',
            hex: '#F59E0B',
            points: [[0.14, 0.41, 0.11], [0.11, 0.24, 0.09], [0.04, 0.06, 0.04]],
            radiusX: 0.055,
            radiusZ: 0.045,
            bellyCenter: 0.5,
          },
        ],
      },
    ],
  },

  triceps: {
    muscle: 'triceps',
    skeleton: 'shoulder_arm',
    defaultFace: 'back',
    subParts: [
      {
        id: 'triceps_long_head',
        hex: '#A855F7',
        name: t('Triceps — Long Head', 'الترايسبس — الرأس الطويل', 'Tricipite — Capo Lungo', 'Triceps — Chef Long', 'Trizeps — Langer Kopf'),
        origin: t('Infraglenoid tubercle of scapula', 'الحديبة تحت الحقانية للوح الكتف', 'Tubercolo sottoglenoideo', 'Tubercule infraglenoidien', 'Tuberculum infraglenoidale'),
        insertion: t('Olecranon process of ulna', 'النتوء المرفقي لعظم الزند', 'Olecrano dell ulna', 'Olecrane de l ulna', 'Olecranon der Ulna'),
        action: t('Elbow extension & shoulder extension', 'مد المرفق وبسط الذراع للخلف', 'Estensione gomito e spalla', 'Extension du coude et de l epaule', 'Ellbogen- & Schulterstreckung'),
        meshes: [
          {
            id: 'triceps_long_belly',
            hex: '#A855F7',
            points: [[0.14, 0.36, -0.07], [0.09, 0.08, -0.15], [0.04, -0.26, -0.15], [0.0, -0.58, -0.07]],
            radiusX: 0.095,
            radiusZ: 0.075,
            bellyCenter: 0.45,
          },
        ],
      },
      {
        id: 'triceps_lateral_head',
        hex: '#38BDF8',
        name: t('Triceps — Lateral Head', 'الترايسبس — الرأس الجانبي', 'Tricipite — Capo Laterale', 'Triceps — Vaste Externe', 'Trizeps — Lateraler Kopf'),
        origin: t('Posterior humerus above radial groove', 'الجهة الخلفية العليا للعضد', 'Omero posteriore prossimale', 'Humerus posterieur superieur', 'Proximale Rueckseite des Humerus'),
        insertion: t('Olecranon via common triceps tendon', 'الوتر المشترك بالزند', 'Tendine tricipitale sull olecrano', 'Tendon sur l olecrane', 'Olecranon (Trizepssehne)'),
        action: t('Primary high-force elbow extension', 'قوة مد المرفق الخارجية (شكل حدوة الحصان)', 'Estensione potente del gomito', 'Extension puissante du coude', 'Kraftvolle Ellbogenstreckung'),
        meshes: [
          {
            id: 'triceps_lateral_belly',
            hex: '#38BDF8',
            points: [[-0.08, 0.28, -0.08], [-0.14, 0.05, -0.15], [-0.09, -0.26, -0.15], [0.0, -0.57, -0.07]],
            radiusX: 0.092,
            radiusZ: 0.072,
            bellyCenter: 0.44,
          },
        ],
      },
      {
        id: 'triceps_medial_head',
        hex: '#EC4899',
        name: t('Triceps — Medial Head', 'الترايسبس — الرأس الإنسي', 'Tricipite — Capo Mediale', 'Triceps — Vaste Interne', 'Trizeps — Medialer Kopf'),
        origin: t('Posterior humerus below radial groove', 'الجهة الخلفية السفلية للعضد', 'Omero posteriore distale', 'Humerus posterieur inferieur', 'Distale Rueckseite des Humerus'),
        insertion: t('Olecranon process & joint capsule', 'النتوء المرفقي ومحفظة المفصل', 'Olecrano e capsula articolare', 'Olecrane et capsule', 'Olecranon & Gelenkkapsel'),
        action: t('Continuous elbow extension & lockout', 'تثبيت ومد المرفق في نهاية الحركة', 'Estensione e blocco gomito', 'Verrouillage et extension continue', 'Dauerhafte Ellbogenstreckung'),
        meshes: [
          {
            id: 'triceps_medial_belly',
            hex: '#EC4899',
            points: [[0.0, 0.05, -0.07], [0.0, -0.25, -0.11], [0.0, -0.56, -0.06]],
            radiusX: 0.09,
            radiusZ: 0.06,
            bellyCenter: 0.52,
          },
        ],
      },
      {
        id: 'anconeus',
        hex: '#F97316',
        name: t('Anconeus', 'العضلة المرفقية', 'Anconeo', 'Ancone', 'Musculus anconeus'),
        origin: t('Lateral epicondyle of humerus', 'اللقيمة الوحشية للعضد', 'Epicondilo laterale omerale', 'Epicondyle lateral humeral', 'Epicondylus lateralis humeri'),
        insertion: t('Lateral olecranon & upper ulna', 'الجزء العلوي الوحشي للزند', 'Ulna prossimale laterale', 'Face laterale de l olecrane', 'Laterale Ulna & Olecranon'),
        action: t('Assists final elbow extension & stabilizes joint', 'المساعدة في فرد المرفق وتثبيته', 'Stabilizza e estende il gomito', 'Stabilise le coude en fin d extension', 'Unterstuetzt Endstreckung'),
        meshes: [
          {
            id: 'anconeus_belly',
            hex: '#F97316',
            points: [[-0.08, -0.52, -0.04], [-0.07, -0.62, -0.07], [-0.02, -0.71, -0.04]],
            radiusX: 0.045,
            radiusZ: 0.036,
            bellyCenter: 0.5,
          },
        ],
      },
    ],
  },

  chest: {
    muscle: 'chest',
    skeleton: 'torso_front',
    defaultFace: 'front',
    subParts: [
      {
        id: 'pec_clavicular',
        hex: '#EF4444',
        name: t('Pectoralis Major — Clavicular (Upper)', 'الصدر العلوي (الترقوي)', 'Grande Pettorale — Clavicolare', 'Grand Pectoral — Faisceau Clavicul.', 'Brust — Oberer Anteil'),
        origin: t('Medial half of clavicle', 'النصف الإنسي لعظم الترقوة', 'Meta mediale della clavicola', 'Clavicule mediale', 'Mediale Schluesselbein-Haelfte'),
        insertion: t('Intertubercular groove of humerus', 'الأخدود العضدي', 'Solco bicipitale dell omero', 'Coulisse bicipitale humerale', 'Crista tuberculi majoris'),
        action: t('Upper arm flexion & upward adduction', 'رفع الذراع للأمام وتقريب الصدر العلوي', 'Flessione e adduzione superiore', 'Flexion et adduction haute', 'Armhebung & obere Adduktion'),
        meshes: [
          {
            id: 'pec_clavicular_l',
            hex: '#EF4444',
            points: [[-0.06, 0.44, 0.14], [-0.25, 0.42, 0.17], [-0.46, 0.34, 0.11]],
            radiusX: 0.085,
            radiusZ: 0.045,
            bellyCenter: 0.48,
          },
          {
            id: 'pec_clavicular_r',
            hex: '#EF4444',
            points: [[0.06, 0.44, 0.14], [0.25, 0.42, 0.17], [0.46, 0.34, 0.11]],
            radiusX: 0.085,
            radiusZ: 0.045,
            bellyCenter: 0.48,
          },
        ],
      },
      {
        id: 'pec_sternal',
        hex: '#22C55E',
        name: t('Pectoralis Major — Sternal (Mid)', 'الصدر الأوسط (القصي)', 'Grande Pettorale — Sternocostale', 'Grand Pectoral — Faisceau Sternal', 'Brust — Mittlerer Anteil'),
        origin: t('Anterior sternum & ribs 1–6', 'عظم القص والأضلاع ١-٦', 'Sterno e cartilagini costali 1-6', 'Sternum et cotes 1 a 6', 'Sternum & Rippen 1–6'),
        insertion: t('Lateral lip of bicipital groove', 'الحافة الوحشية للأخدود العضدي', 'Cresta del tubercolo maggiore', 'Humerus proximal anterieur', 'Humerus (Crista tuberculi majoris)'),
        action: t('Horizontal adduction & pressing', 'ضم الذراعين أفقياً والدفع', 'Adduzione orizzontale e spinta', 'Adduction horizontale et developpe', 'Horizontale Adduktion & Druecken'),
        meshes: [
          {
            id: 'pec_sternal_l',
            hex: '#22C55E',
            points: [[-0.04, 0.27, 0.17], [-0.24, 0.29, 0.20], [-0.46, 0.31, 0.10]],
            radiusX: 0.115,
            radiusZ: 0.052,
            bellyCenter: 0.45,
          },
          {
            id: 'pec_sternal_r',
            hex: '#22C55E',
            points: [[0.04, 0.27, 0.17], [0.24, 0.29, 0.20], [0.46, 0.31, 0.10]],
            radiusX: 0.115,
            radiusZ: 0.052,
            bellyCenter: 0.45,
          },
        ],
      },
      {
        id: 'pec_abdominal',
        hex: '#3B82F6',
        name: t('Pectoralis Major — Abdominal (Lower)', 'الصدر السفلي', 'Grande Pettorale — Addominale', 'Grand Pectoral — Faisceau Inferieur', 'Brust — Unterer Anteil'),
        origin: t('External oblique aponeurosis & lower ribs', 'غمد العضلة المائلة والأضلاع السفلية', 'Guaina del retto e coste inferiori', 'Aponevrose abdominale et basses cotes', 'Rektusscheide & untere Rippen'),
        insertion: t('Proximal anterior humerus', 'العضد الأمامي العلوي', 'Omero prossimale', 'Humerus proximal', 'Proximale Humerusleiste'),
        action: t('Downward & inward arm adduction', 'سحب الذراع للأسفل والداخل', 'Adduzione verso il basso', 'Adduction vers le bas', 'Adduktion nach unten'),
        meshes: [
          {
            id: 'pec_abd_l',
            hex: '#3B82F6',
            points: [[-0.06, 0.14, 0.16], [-0.26, 0.20, 0.18], [-0.45, 0.32, 0.09]],
            radiusX: 0.08,
            radiusZ: 0.042,
            bellyCenter: 0.45,
          },
          {
            id: 'pec_abd_r',
            hex: '#3B82F6',
            points: [[0.06, 0.14, 0.16], [0.26, 0.20, 0.18], [0.45, 0.32, 0.09]],
            radiusX: 0.08,
            radiusZ: 0.042,
            bellyCenter: 0.45,
          },
        ],
      },
      {
        id: 'pec_minor',
        hex: '#F59E0B',
        name: t('Pectoralis Minor', 'الصدرية الصغيرة', 'Piccolo Pettorale', 'Petit Pectoral', 'Musculus pectoralis minor'),
        origin: t('Anterior surfaces of ribs 3–5', 'الأضلاع ٣-٥', 'Coste 3-5', 'Cotes 3 a 5', 'Rippen 3–5'),
        insertion: t('Coracoid process of scapula', 'الناتئ الغرابي للوح الكتف', 'Processo coracoideo', 'Processus coracoide', 'Processus coracoideus'),
        action: t('Scapular depression & protraction', 'خفض وثبات لوح الكتف للأمام', 'Depressione e protrazione scapolare', 'Abaissement et protraction scapulaire', 'Schulterblatt-Senkung'),
        meshes: [
          {
            id: 'pec_minor_l',
            hex: '#F59E0B',
            points: [[-0.18, 0.16, 0.13], [-0.28, 0.28, 0.14], [-0.36, 0.39, 0.11]],
            radiusX: 0.052,
            radiusZ: 0.032,
            bellyCenter: 0.5,
          },
          {
            id: 'pec_minor_r',
            hex: '#F59E0B',
            points: [[0.18, 0.16, 0.13], [0.28, 0.28, 0.14], [0.36, 0.39, 0.11]],
            radiusX: 0.052,
            radiusZ: 0.032,
            bellyCenter: 0.5,
          },
        ],
      },
    ],
  },

  deltoids: {
    muscle: 'deltoids',
    skeleton: 'shoulder_arm',
    defaultFace: 'front',
    subParts: [
      {
        id: 'delt_anterior',
        hex: '#F97316',
        name: t('Anterior Deltoid', 'الكتف الأمامي', 'Deltoide Anteriore', 'Deltoide Anterieur', 'Vorderer Deltamuskel'),
        origin: t('Lateral third of clavicle', 'الثلث الوحشي للترقوة', 'Terzo laterale della clavicola', 'Tiers lateral de la clavicule', 'Laterales Schluesselbein'),
        insertion: t('Deltoid tuberosity of humerus', 'الأحدوبة الدالية للعضد', 'Tuberosita deltoidea', 'V deltoidien', 'Tuberositas deltoidea'),
        action: t('Shoulder flexion & internal rotation', 'رفع الذراع للأمام والدوران الداخلي', 'Flessione e rotazione interna', 'Flexion avant du bras', 'Frontheben & Innenrotation'),
        meshes: [
          {
            id: 'delt_ant_belly',
            hex: '#F97316',
            points: [[0.06, 0.56, 0.07], [-0.04, 0.44, 0.14], [-0.09, 0.24, 0.12], [-0.04, 0.05, 0.06]],
            radiusX: 0.088,
            radiusZ: 0.065,
            bellyCenter: 0.46,
          },
        ],
      },
      {
        id: 'delt_lateral',
        hex: '#22C55E',
        name: t('Lateral Deltoid', 'الكتف الجانبي', 'Deltoide Laterale', 'Deltoide Moyen', 'Seitlicher Deltamuskel'),
        origin: t('Acromion process of scapula', 'الأخرم (قمة لوح الكتف)', 'Acromion della scapola', 'Acromion', 'Acromion der Scapula'),
        insertion: t('Deltoid tuberosity of humerus', 'الأحدوبة الدالية للعضد', 'Tuberosita deltoidea', 'V deltoidien', 'Tuberositas deltoidea'),
        action: t('Shoulder abduction (lateral raises)', 'رفع الذراع جانبياً (الرفرفة)', 'Abduzione della spalla', 'Abduction du bras', 'Seitheben (Abduktion)'),
        meshes: [
          {
            id: 'delt_lat_belly',
            hex: '#22C55E',
            points: [[-0.08, 0.54, -0.02], [-0.16, 0.42, 0.02], [-0.15, 0.24, 0.03], [-0.05, 0.05, 0.02]],
            radiusX: 0.096,
            radiusZ: 0.072,
            bellyCenter: 0.46,
          },
        ],
      },
      {
        id: 'delt_posterior',
        hex: '#8B5CF6',
        name: t('Posterior Deltoid', 'الكتف الخلفي', 'Deltoide Posteriore', 'Deltoide Posterieur', 'Hinterer Deltamuskel'),
        origin: t('Spine of scapula', 'شوكة لوح الكتف', 'Spina della scapola', 'Epine de la scapula', 'Spina scapulae'),
        insertion: t('Deltoid tuberosity of humerus', 'الأحدوبة الدالية للعضد', 'Tuberosita deltoidea', 'V deltoidien', 'Tuberositas deltoidea'),
        action: t('Horizontal abduction & external rotation', 'السحب الخلفي والدوران الخارجي', 'Abduzione orizzontale e rotazione est.', 'Extension et rotation externe', 'Rueckfuehren & Aussenrotation'),
        meshes: [
          {
            id: 'delt_post_belly',
            hex: '#8B5CF6',
            points: [[0.18, 0.50, -0.10], [-0.04, 0.42, -0.13], [-0.10, 0.23, -0.11], [-0.04, 0.05, -0.04]],
            radiusX: 0.085,
            radiusZ: 0.06,
            bellyCenter: 0.46,
          },
        ],
      },
      {
        id: 'supraspinatus',
        hex: '#EF4444',
        name: t('Rotator Cuff (Supraspinatus)', 'العضلة فوق الشوكة (المدورة)', 'Cuffia dei Rotatori (Sovraspinato)', 'Coiffe des rotateurs (Supra-epineux)', 'Rotatorenmanschette (Supraspinatus)'),
        origin: t('Supraspinous fossa of scapula', 'الحفرة فوق الشوكية', 'Fossa sovraspinata', 'Fosse supra-epineuse', 'Fossa supraspinata'),
        insertion: t('Greater tubercle of humerus', 'الحديبة الكبرى للعضد', 'Tubercolo maggiore omerale', 'Grand tubercule humeral', 'Tuberculum majus'),
        action: t('Initiates abduction & stabilizes humeral head', 'تثبيت مفصل الكتف وبدء الرفع', 'Stabilizza testa omerale', 'Stabilise l articulation gleno-humerale', 'Gelenkzentrierung & Abduktionsstart'),
        meshes: [
          {
            id: 'supra_belly',
            hex: '#EF4444',
            points: [[0.28, 0.52, -0.07], [0.10, 0.51, -0.03], [-0.05, 0.48, 0.02]],
            radiusX: 0.055,
            radiusZ: 0.045,
            bellyCenter: 0.5,
          },
        ],
      },
    ],
  },

  'upper-back': {
    muscle: 'upper-back',
    skeleton: 'torso_back',
    defaultFace: 'back',
    subParts: [
      {
        id: 'latissimus_dorsi',
        hex: '#6366F1',
        name: t('Latissimus Dorsi', 'العضلة الظهرية العريضة (المجنص)', 'Gran Dorsale', 'Grand Dorsal', 'Latissimus Dorsi'),
        origin: t('T7–L5 spinous processes, thoracolumbar fascia & iliac crest', 'الفقرات الصدرية والقطنية والحرقفة', 'Vertebre T7-L5, fascia e cresta iliaca', 'Vertebres T7-L5 et crete iliaque', 'T7–L5, Faszie & Becken'),
        insertion: t('Floor of intertubercular groove of humerus', 'الأخدود بين حديبتي العضد', 'Solco bicipitale omerale', 'Sillon intertuberculaire humeral', 'Sulcus intertubercularis'),
        action: t('Shoulder adduction & extension (pulldowns & rows)', 'سحب الذراع للأسفل والخلف (العقلة والسحب)', 'Adduzione ed estensione braccio', 'Extension et adduction du bras', 'Adduktion & Armzug nach hinten'),
        meshes: [
          {
            id: 'lat_l',
            hex: '#6366F1',
            points: [[-0.08, -0.18, -0.10], [-0.22, 0.04, -0.13], [-0.36, 0.24, -0.10], [-0.46, 0.34, -0.05]],
            radiusX: 0.145,
            radiusZ: 0.045,
            bellyCenter: 0.52,
          },
          {
            id: 'lat_r',
            hex: '#6366F1',
            points: [[0.08, -0.18, -0.10], [0.22, 0.04, -0.13], [0.36, 0.24, -0.10], [0.46, 0.34, -0.05]],
            radiusX: 0.145,
            radiusZ: 0.045,
            bellyCenter: 0.52,
          },
        ],
      },
      {
        id: 'rhomboids',
        hex: '#EF4444',
        name: t('Rhomboid Major & Minor', 'العضلات المعينية', 'Romboidi Maggiore e Minore', 'Rhomboides', 'Rhomboideus Major & Minor'),
        origin: t('C7–T5 spinous processes', 'الفقرات الرقبية والصدريّة العليا', 'Processi spinosi C7-T5', 'Vertebres C7 a T5', 'Dornfortsaetze C7–T5'),
        insertion: t('Medial border of scapula', 'الحافة الإنسية للوح الكتف', 'Margine mediale della scapola', 'Bord medial de la scapula', 'Medialer Schulterblattrand'),
        action: t('Scapular retraction & downward rotation', 'ضم لوحي الكتف للخلف وتثبيت الوضعية', 'Retrazione scapolare', 'Retraction des omoplates', 'Schulterblatt-Retraktion'),
        meshes: [
          {
            id: 'rhomb_l',
            hex: '#EF4444',
            points: [[-0.04, 0.44, -0.10], [-0.14, 0.37, -0.12], [-0.23, 0.31, -0.11]],
            radiusX: 0.072,
            radiusZ: 0.036,
            bellyCenter: 0.5,
          },
          {
            id: 'rhomb_r',
            hex: '#EF4444',
            points: [[0.04, 0.44, -0.10], [0.14, 0.37, -0.12], [0.23, 0.31, -0.11]],
            radiusX: 0.072,
            radiusZ: 0.036,
            bellyCenter: 0.5,
          },
        ],
      },
      {
        id: 'teres_major',
        hex: '#22C55E',
        name: t('Teres Major', 'المدورة الكبيرة', 'Grande Rotondo', 'Grand Rond', 'Teres Major'),
        origin: t('Inferior angle of scapula', 'الزاوية السفلية للوح الكتف', 'Angolo inferiore della scapola', 'Angle inferieur de la scapula', 'Angulus inferior scapulae'),
        insertion: t('Medial lip of bicipital groove', 'الحافة الإنسية لأخدود العضد', 'Cresta del tubercolo minore', 'Lievre mediale humerale', 'Crista tuberculi minoris'),
        action: t('Internal rotation & adduction (assists lats)', 'تقريب العضد وتدويره داخلياً (مساعد للمجنص)', 'Adduzione e intrarotazione', 'Adduction et rotation interne', 'Innenrotation & Adduktion'),
        meshes: [
          {
            id: 'teres_l',
            hex: '#22C55E',
            points: [[-0.25, 0.25, -0.12], [-0.36, 0.30, -0.10], [-0.45, 0.35, -0.05]],
            radiusX: 0.052,
            radiusZ: 0.038,
            bellyCenter: 0.5,
          },
          {
            id: 'teres_r',
            hex: '#22C55E',
            points: [[0.25, 0.25, -0.12], [0.36, 0.30, -0.10], [0.45, 0.35, -0.05]],
            radiusX: 0.052,
            radiusZ: 0.038,
            bellyCenter: 0.5,
          },
        ],
      },
      {
        id: 'infraspinatus',
        hex: '#F59E0B',
        name: t('Infraspinatus', 'تحت الشوكة', 'Sottospinato', 'Infra-epineux', 'Infraspinatus'),
        origin: t('Infraspinous fossa of scapula', 'الحفرة تحت الشوكية للوح الكتف', 'Fossa sottospinata', 'Fosse infra-epineuse', 'Fossa infraspinata'),
        insertion: t('Greater tubercle of humerus', 'الحديبة الكبرى للعضد', 'Tubercolo maggiore omerale', 'Grand tubercule humeral', 'Tuberculum majus'),
        action: t('External shoulder rotation & joint stability', 'التدوير الخارجي وتثبيت الكتف', 'Rotazione esterna della spalla', 'Rotation externe de l epaule', 'Aussenrotation der Schulter'),
        meshes: [
          {
            id: 'infra_l',
            hex: '#F59E0B',
            points: [[-0.22, 0.36, -0.13], [-0.32, 0.38, -0.13], [-0.44, 0.40, -0.07]],
            radiusX: 0.065,
            radiusZ: 0.038,
            bellyCenter: 0.5,
          },
          {
            id: 'infra_r',
            hex: '#F59E0B',
            points: [[0.22, 0.36, -0.13], [0.32, 0.38, -0.13], [0.44, 0.40, -0.07]],
            radiusX: 0.065,
            radiusZ: 0.038,
            bellyCenter: 0.5,
          },
        ],
      },
    ],
  },

  trapezius: {
    muscle: 'trapezius',
    skeleton: 'torso_back',
    defaultFace: 'back',
    subParts: [
      {
        id: 'traps_upper',
        hex: '#EC4899',
        name: t('Upper Trapezius', 'الترابيس العلوية', 'Trapezio Superiore', 'Trapeze Superieur', 'Oberer Trapezmuskel'),
        origin: t('Occipital protuberance & C1–C7 nuchal ligament', 'الجمجمة والرقبة C1–C7', 'Protuberanza occipitale e C1-C7', 'Occiput et nuque C1-C7', 'Hinterkopf & Nackenband'),
        insertion: t('Lateral clavicle & acromion', 'الترقوة الوحشية والأخرم', 'Clavicola laterale e acromion', 'Clavicule externe et acromion', 'Clavicula & Acromion'),
        action: t('Scapular elevation (shrugs)', 'رفع لوحي الكتف للأعلى', 'Elevazione scapolare', 'Elevation des epaules', 'Schulterheben (Shrugs)'),
        meshes: [
          {
            id: 'traps_up_l',
            hex: '#EC4899',
            points: [[-0.03, 0.68, -0.07], [-0.14, 0.56, -0.08], [-0.32, 0.47, -0.06]],
            radiusX: 0.068,
            radiusZ: 0.048,
            bellyCenter: 0.48,
          },
          {
            id: 'traps_up_r',
            hex: '#EC4899',
            points: [[0.03, 0.68, -0.07], [0.14, 0.56, -0.08], [0.32, 0.47, -0.06]],
            radiusX: 0.068,
            radiusZ: 0.048,
            bellyCenter: 0.48,
          },
        ],
      },
      {
        id: 'traps_mid',
        hex: '#3B82F6',
        name: t('Middle Trapezius', 'الترابيس الوسطى', 'Trapezio Medio', 'Trapeze Moyen', 'Mittlerer Trapezmuskel'),
        origin: t('C7–T3 spinous processes', 'الفقرات C7–T3', 'Vertebre C7-T3', 'Vertebres C7-T3', 'Dornfortsaetze C7–T3'),
        insertion: t('Medial acromion & scapular spine', 'شوكة لوح الكتف', 'Spina della scapola', 'Epine scapulaire', 'Spina scapulae'),
        action: t('Scapular retraction (horizontal rows)', 'ضم لوحي الكتف للداخل', 'Retrazione scapolare', 'Retraction scapulaire', 'Schulterblatt-Retraktion'),
        meshes: [
          {
            id: 'traps_mid_l',
            hex: '#3B82F6',
            points: [[-0.02, 0.46, -0.11], [-0.17, 0.45, -0.13], [-0.31, 0.44, -0.10]],
            radiusX: 0.07,
            radiusZ: 0.038,
            bellyCenter: 0.45,
          },
          {
            id: 'traps_mid_r',
            hex: '#3B82F6',
            points: [[0.02, 0.46, -0.11], [0.17, 0.45, -0.13], [0.31, 0.44, -0.10]],
            radiusX: 0.07,
            radiusZ: 0.038,
            bellyCenter: 0.45,
          },
        ],
      },
      {
        id: 'traps_lower',
        hex: '#22C55E',
        name: t('Lower Trapezius', 'الترابيس السفلية', 'Trapezio Inferiore', 'Trapeze Inferieur', 'Unterer Trapezmuskel'),
        origin: t('T4–T12 spinous processes', 'الفقرات الصدرية T4–T12', 'Vertebre toraciche T4-T12', 'Vertebres T4-T12', 'Brustwirbel T4–T12'),
        insertion: t('Root of scapular spine', 'قاعدة شوكة لوح الكتف', 'Base della spina scapolare', 'Base de l epine scapulaire', 'Trigonum spinae scapulae'),
        action: t('Scapular depression & upward rotation', 'سحب لوح الكتف للأسفل وتدويره للأعلى', 'Depressione scapolare', 'Abaissement et sonnette externe', 'Senkung der Schulterblaetter'),
        meshes: [
          {
            id: 'traps_low_l',
            hex: '#22C55E',
            points: [[-0.02, 0.14, -0.11], [-0.12, 0.28, -0.13], [-0.26, 0.41, -0.11]],
            radiusX: 0.072,
            radiusZ: 0.035,
            bellyCenter: 0.55,
          },
          {
            id: 'traps_low_r',
            hex: '#22C55E',
            points: [[0.02, 0.14, -0.11], [0.12, 0.28, -0.13], [0.26, 0.41, -0.11]],
            radiusX: 0.072,
            radiusZ: 0.035,
            bellyCenter: 0.55,
          },
        ],
      },
      {
        id: 'levator_scapulae',
        hex: '#F59E0B',
        name: t('Levator Scapulae', 'رافعة لوح الكتف', 'Elevatore della Scapola', 'Elevateur de la Scapula', 'Schulterblattheber'),
        origin: t('C1–C4 transverse processes', 'الفقرات الرقبية C1–C4', 'Processi trasversi C1-C4', 'Vertebres C1 a C4', 'Halswirbel C1–C4'),
        insertion: t('Superior angle of scapula', 'الزاوية العلوية للوح الكتف', 'Angolo superiore della scapola', 'Angle superieur scapulaire', 'Angulus superior scapulae'),
        action: t('Elevates & tilts scapula', 'رفع وإمالة لوح الكتف', 'Eleva la scapola', 'Eleve l omoplate', 'Hebt das Schulterblatt'),
        meshes: [
          {
            id: 'lev_l',
            hex: '#F59E0B',
            points: [[-0.05, 0.72, -0.04], [-0.12, 0.58, -0.07], [-0.19, 0.46, -0.09]],
            radiusX: 0.042,
            radiusZ: 0.035,
            bellyCenter: 0.5,
          },
          {
            id: 'lev_r',
            hex: '#F59E0B',
            points: [[0.05, 0.72, -0.04], [0.12, 0.58, -0.07], [0.19, 0.46, -0.09]],
            radiusX: 0.042,
            radiusZ: 0.035,
            bellyCenter: 0.5,
          },
        ],
      },
    ],
  },

  abs: {
    muscle: 'abs',
    skeleton: 'torso_front',
    defaultFace: 'front',
    subParts: [
      {
        id: 'rectus_upper',
        hex: '#84CC16',
        name: t('Upper Rectus Abdominis', 'البطن المستقيمة العليا', 'Retto Addominale Superiore', 'Grand Droit Superieur', 'Oberer Gerader Bauchmuskel'),
        origin: t('Xiphoid process & costal cartilages 5–7', 'الغضاريف الضلعية ٥-٧', 'Cartilagini costali 5-7', 'Cotes 5 a 7 et xiphoide', 'Rippenknorpel 5–7 & Xiphoid'),
        insertion: t('First tendinous intersection', 'التقاطع الوتري الأول', 'Prima intersezione tendinea', 'Premiere intersection tendineuse', 'Erste Zwischensehne'),
        action: t('Upper trunk flexion (crunches)', 'ثني الجذع العلوي للأمام', 'Flessione del tronco superiore', 'Flexion du haut du buste', 'Oberkoerperbeugung'),
        meshes: [
          { id: 'abs_up_l', hex: '#84CC16', points: [[-0.07, 0.14, 0.16], [-0.07, 0.03, 0.18]], radiusX: 0.055, radiusZ: 0.036, bellyCenter: 0.5 },
          { id: 'abs_up_r', hex: '#84CC16', points: [[0.07, 0.14, 0.16], [0.07, 0.03, 0.18]], radiusX: 0.055, radiusZ: 0.036, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'rectus_mid',
        hex: '#22C55E',
        name: t('Middle Rectus Abdominis', 'البطن المستقيمة الوسطى', 'Retto Addominale Medio', 'Grand Droit Moyen', 'Mittlerer Gerader Bauchmuskel'),
        origin: t('Upper rectus intersection', 'منطقة البطن الوسطى', 'Segmento medio del retto', 'Segment median', 'Mittleres Segment'),
        insertion: t('Umbilical tendinous band', 'الرباط السري', 'Intersezione ombelicale', 'Intersection ombilicale', 'Bauchnabel-Sehnenband'),
        action: t('Spinal flexion & core bracing', 'تثبيت الجذع وضغط البطن', 'Stabilità e flessione spinale', 'Gainage et flexion spinale', 'Rumpfstabilisation'),
        meshes: [
          { id: 'abs_mid_l', hex: '#22C55E', points: [[-0.07, 0.01, 0.18], [-0.07, -0.11, 0.18]], radiusX: 0.054, radiusZ: 0.036, bellyCenter: 0.5 },
          { id: 'abs_mid_r', hex: '#22C55E', points: [[0.07, 0.01, 0.18], [0.07, -0.11, 0.18]], radiusX: 0.054, radiusZ: 0.036, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'rectus_lower',
        hex: '#14B8A6',
        name: t('Lower Rectus Abdominis', 'البطن المستقيمة السفلى', 'Retto Addominale Inferiore', 'Grand Droit Inferieur', 'Unterer Gerader Bauchmuskel'),
        origin: t('Pubic symphysis & pubic crest', 'عظم العانة', 'Sinfisi pubica', 'Symphyse pubienne', 'Schambein (Os pubis)'),
        insertion: t('Mid-rectus segment', 'الجزء الأوسط للبطن', 'Segmento medio', 'Segment moyen', 'Mittlerer Bauchabschnitt'),
        action: t('Posterior pelvic tilt & leg raises', 'إمالة الحوض ورفع الساقين', 'Retroversione bacino e leg raise', 'Retroversion du bassin', 'Beckenkippung & Beinheben'),
        meshes: [
          { id: 'abs_low_l', hex: '#14B8A6', points: [[-0.06, -0.13, 0.18], [-0.04, -0.35, 0.16]], radiusX: 0.05, radiusZ: 0.034, bellyCenter: 0.42 },
          { id: 'abs_low_r', hex: '#14B8A6', points: [[0.06, -0.13, 0.18], [0.04, -0.35, 0.16]], radiusX: 0.05, radiusZ: 0.034, bellyCenter: 0.42 },
        ],
      },
      {
        id: 'linea_alba',
        hex: '#E2E8F0',
        name: t('Linea Alba & Tendinous Bands', 'الخط الأبيض والأربطة الوترية', 'Linea Alba e Intersezioni', 'Ligne Blanche et Intersections', 'Linea Alba & Sehnenbaender'),
        origin: t('Xiphoid cartilage', 'الناتئ الخنجري', 'Cartilagine xifoidea', 'Cartilage xiphoide', 'Schwertfortsatz'),
        insertion: t('Pubic symphysis', 'الارتفاق العاني', 'Sinfisi pubica', 'Symphyse pubienne', 'Schambeinfuge'),
        action: t('Stabilizes & transmits tension across core', 'ربط وتوزيع الشد بين عضلات البطن', 'Collega i segmenti addominali', 'Relie les faisceaux abdominaux', 'Stabilisiert die Bauchwand'),
        meshes: [
          { id: 'linea_center', hex: '#E2E8F0', points: [[0, 0.16, 0.175], [0, -0.10, 0.19], [0, -0.36, 0.165]], radiusX: 0.015, radiusZ: 0.014, materialKind: 'tendon', bellyCenter: 0.5 },
        ],
      },
    ],
  },

  obliques: {
    muscle: 'obliques',
    skeleton: 'torso_front',
    defaultFace: 'front',
    subParts: [
      {
        id: 'external_oblique',
        hex: '#EAB308',
        name: t('External Oblique', 'المائلة الخارجية', 'Obliquo Esterno', 'Oblique Externe', 'Aeusserer schraeger Bauchmuskel'),
        origin: t('Lower ribs 5–12', 'الأضلاع ٥-١٢', 'Coste 5-12', 'Cotes 5 a 12', 'Untere Rippen 5–12'),
        insertion: t('Iliac crest & linea alba', 'عرف الحرقفة والخط الأبيض', 'Cresta iliaca e linea alba', 'Crete iliaque et ligne blanche', 'Beckenkamm & Linea alba'),
        action: t('Contralateral trunk rotation & lateral flexion', 'تدوير الجذع والميل الجانبي', 'Rotazione e flessione laterale', 'Rotation et flexion laterale', 'Rumpfrotation & Seitneigung'),
        meshes: [
          { id: 'ext_ob_l', hex: '#EAB308', points: [[-0.31, 0.14, 0.07], [-0.26, -0.05, 0.13], [-0.18, -0.26, 0.15]], radiusX: 0.072, radiusZ: 0.04, bellyCenter: 0.5 },
          { id: 'ext_ob_r', hex: '#EAB308', points: [[0.31, 0.14, 0.07], [0.26, -0.05, 0.13], [0.18, -0.26, 0.15]], radiusX: 0.072, radiusZ: 0.04, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'internal_oblique',
        hex: '#F97316',
        name: t('Internal Oblique', 'المائلة الداخلية', 'Obliquo Interno', 'Oblique Interne', 'Innerer schraeger Bauchmuskel'),
        origin: t('Iliac crest & thoracolumbar fascia', 'عرف الحرقفة واللفافة القطنية', 'Cresta iliaca e fascia lombare', 'Crete iliaque et fascia', 'Beckenkamm & Rueckenfaszie'),
        insertion: t('Ribs 10–12 & linea alba', 'الأضلاع ١٠-١٢ والخط الأبيض', 'Coste 10-12 e linea alba', 'Cotes 10 a 12', 'Rippen 10–12 & Linea alba'),
        action: t('Ipsilateral rotation & intra-abdominal bracing', 'التدوير لنفس الجهة وتثبيت الجذع', 'Rotazione omolaterale e tenuta', 'Rotation ipsilaterale et gainage', 'Gleichseitige Rotation & Druck'),
        meshes: [
          { id: 'int_ob_l', hex: '#F97316', points: [[-0.25, -0.24, 0.09], [-0.20, -0.08, 0.12], [-0.15, 0.08, 0.13]], radiusX: 0.055, radiusZ: 0.032, bellyCenter: 0.5 },
          { id: 'int_ob_r', hex: '#F97316', points: [[0.25, -0.24, 0.09], [0.20, -0.08, 0.12], [0.15, 0.08, 0.13]], radiusX: 0.055, radiusZ: 0.032, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'transversus_abdominis',
        hex: '#06B6D4',
        name: t('Transversus Abdominis', 'البطن المستعرضة', 'Trasverso dell Addome', 'Transverse de l Abdomen', 'Querer Bauchmuskel'),
        origin: t('Iliac crest & lower costal cartilages', 'الأضلاع السفلية والحرقفة', 'Coste inferiori e cresta iliaca', 'Basses cotes et crete iliaque', 'Rippen & Darmbeinkamm'),
        insertion: t('Linea alba & pubic crest', 'الخط الأبيض وعظم العانة', 'Linea alba e pube', 'Ligne blanche et pubis', 'Linea alba & Schambein'),
        action: t('Deep core corset & spinal stabilization', 'الحزام العميق لحماية الفقرات', 'Corsetto naturale e stabilita', 'Gaine profonde stabilisatrice', 'Tiefes Rumpfkorsett'),
        meshes: [
          { id: 'trans_l', hex: '#06B6D4', points: [[-0.28, -0.06, 0.05], [-0.18, -0.09, 0.13], [-0.08, -0.10, 0.15]], radiusX: 0.048, radiusZ: 0.028, bellyCenter: 0.5 },
          { id: 'trans_r', hex: '#06B6D4', points: [[0.28, -0.06, 0.05], [0.18, -0.09, 0.13], [0.08, -0.10, 0.15]], radiusX: 0.048, radiusZ: 0.028, bellyCenter: 0.5 },
        ],
      },
    ],
  },

  serratus: {
    muscle: 'serratus',
    skeleton: 'torso_front',
    defaultFace: 'front',
    subParts: [
      {
        id: 'serratus_upper',
        hex: '#14B8A6',
        name: t('Serratus Anterior (Upper Digitations)', 'المنشارية الأمامية (العليا)', 'Dentato Anteriore (Superiore)', 'Dentele Anterieur (Superieur)', 'Vorderer Saegemuskel (Oben)'),
        origin: t('External ribs 1–4', 'الأضلاع ١-٤', 'Coste 1-4', 'Cotes 1 a 4', 'Rippen 1–4'),
        insertion: t('Superior medial border of scapula', 'الحافة العلوية للوح الكتف', 'Bordo mediale superiore scapola', 'Bord medial superieur scapulaire', 'Oberer Schulterblattrand'),
        action: t('Scapular protraction (punching & overhead stability)', 'دفع لوح الكتف للأمام وتثبيته فوق الرأس', 'Protrazione scapolare', 'Protraction de l omoplate', 'Schulterblatt-Protraktion'),
        meshes: [
          { id: 'ser_u_l', hex: '#14B8A6', points: [[-0.25, 0.25, 0.13], [-0.34, 0.27, 0.06], [-0.36, 0.29, -0.05]], radiusX: 0.046, radiusZ: 0.028, bellyCenter: 0.5 },
          { id: 'ser_u_r', hex: '#14B8A6', points: [[0.25, 0.25, 0.13], [0.34, 0.27, 0.06], [0.36, 0.29, -0.05]], radiusX: 0.046, radiusZ: 0.028, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'serratus_lower',
        hex: '#38BDF8',
        name: t('Serratus Anterior (Lower Digitations)', 'المنشارية الأمامية (السفلى)', 'Dentato Anteriore (Inferiore)', 'Dentele Anterieur (Inferieur)', 'Vorderer Saegemuskel (Unten)'),
        origin: t('External ribs 5–9', 'الأضلاع ٥-٩', 'Coste 5-9', 'Cotes 5 a 9', 'Rippen 5–9'),
        insertion: t('Inferior angle of scapula', 'الزاوية السفلية للوح الكتف', 'Angolo inferiore della scapola', 'Angle inferieur scapulaire', 'Unterer Schulterblattwinkel'),
        action: t('Upward scapular rotation during overhead press', 'تدوير لوح الكتف للأعلى في الضغط العلوي', 'Rotazione verso l alto scapola', 'Sonnette externe de l omoplate', 'Schulterblatt-Drehung nach oben'),
        meshes: [
          { id: 'ser_l_l1', hex: '#38BDF8', points: [[-0.23, 0.15, 0.14], [-0.33, 0.19, 0.05], [-0.34, 0.23, -0.06]], radiusX: 0.036, radiusZ: 0.024, bellyCenter: 0.5 },
          { id: 'ser_l_r1', hex: '#38BDF8', points: [[0.23, 0.15, 0.14], [0.33, 0.19, 0.05], [0.34, 0.23, -0.06]], radiusX: 0.036, radiusZ: 0.024, bellyCenter: 0.5 },
          { id: 'ser_l_l2', hex: '#38BDF8', points: [[-0.24, 0.07, 0.13], [-0.33, 0.13, 0.04], [-0.33, 0.19, -0.06]], radiusX: 0.034, radiusZ: 0.024, bellyCenter: 0.5 },
          { id: 'ser_l_r2', hex: '#38BDF8', points: [[0.24, 0.07, 0.13], [0.33, 0.13, 0.04], [0.33, 0.19, -0.06]], radiusX: 0.034, radiusZ: 0.024, bellyCenter: 0.5 },
        ],
      },
    ],
  },

  'lower-back': {
    muscle: 'lower-back',
    skeleton: 'torso_back',
    defaultFace: 'back',
    subParts: [
      {
        id: 'erector_spinae',
        hex: '#F43F5E',
        name: t('Erector Spinae', 'ناصبة الفقار', 'Erettori Spinali', 'Erecteurs du Rachis', 'Rueckenstrecker (Erector Spinae)'),
        origin: t('Sacrum, iliac crest & lumbar vertebrae', 'العجز والحرقفة والفقرات القطنية', 'Osso sacro e cresta iliaca', 'Sacrum et crete iliaque', 'Kreuzbein & Becken'),
        insertion: t('Ribs & thoracic/cervical vertebrae', 'الأضلاع والفقرات الصدرية', 'Coste e vertebre toraciche', 'Cotes et rachis thoracique', 'Rippen & Brustwirbel'),
        action: t('Spinal extension & deadlift/hinge stability', 'استقامة العمود الفقري وحمايته أثناء السحب', 'Estensione della colonna', 'Extension vertebrale', 'Wirbelsaeulenstreckung'),
        meshes: [
          { id: 'erect_l', hex: '#F43F5E', points: [[-0.06, -0.32, -0.10], [-0.07, -0.06, -0.12], [-0.07, 0.24, -0.12]], radiusX: 0.058, radiusZ: 0.048, bellyCenter: 0.45 },
          { id: 'erect_r', hex: '#F43F5E', points: [[0.06, -0.32, -0.10], [0.07, -0.06, -0.12], [0.07, 0.24, -0.12]], radiusX: 0.058, radiusZ: 0.048, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'quadratus_lumborum',
        hex: '#F59E0B',
        name: t('Quadratus Lumborum', 'المربعة القطنية', 'Quadrato dei Lombi', 'Carre des Lombes', 'Quadratus Lumborum'),
        origin: t('Posterior iliac crest', 'الحرقفة الخلفية', 'Cresta iliaca posteriore', 'Crete iliaque posterieure', 'Hinterer Beckenkamm'),
        insertion: t('12th rib & L1–L4 transverse processes', 'الضلع ١٢ والفقرات القطنية', 'Dodicesima costa e L1-L4', '12e cote et vertebres L1-L4', '12. Rippe & Lendenwirbel'),
        action: t('Lateral pelvic stability & side bending', 'ثبات الحوض الجانبي وحماية أسفل الظهر', 'Stabilità pelvica laterale', 'Stabilisation lombaire laterale', 'Seitliche Beckenstabilitaet'),
        meshes: [
          { id: 'ql_l', hex: '#F59E0B', points: [[-0.17, -0.26, -0.08], [-0.14, -0.11, -0.09], [-0.11, 0.03, -0.08]], radiusX: 0.062, radiusZ: 0.034, bellyCenter: 0.5 },
          { id: 'ql_r', hex: '#F59E0B', points: [[0.17, -0.26, -0.08], [0.14, -0.11, -0.09], [0.11, 0.03, -0.08]], radiusX: 0.062, radiusZ: 0.034, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'multifidus',
        hex: '#A855F7',
        name: t('Multifidus', 'العضلة عديدة الفلوح', 'Multifido', 'Multifidus', 'Musculus multifidus'),
        origin: t('Sacrum & vertebral articular processes', 'العجز والفقرات', 'Osso sacro e vertebre', 'Sacrum et rachis', 'Kreuzbein & Wirbelboegen'),
        insertion: t('Spinous processes 2–4 segments higher', 'الفقرات الأعلى بدرجتين إلى أربع', 'Processi spinosi superiori', 'Epineuses sus-jacentes', 'Dornfortsaetze weiter oben'),
        action: t('Segmental lumbar joint stabilization', 'تثبيت كل فقرة قطنية بدقة', 'Stabilizzazione segmentale', 'Stabilisation vertebrale fine', 'Segmentale Stabilisation'),
        meshes: [
          { id: 'mult_c', hex: '#A855F7', points: [[0, -0.34, -0.11], [0, -0.12, -0.13], [0, 0.06, -0.12]], radiusX: 0.042, radiusZ: 0.036, bellyCenter: 0.5 },
        ],
      },
    ],
  },

  forearm: {
    muscle: 'forearm',
    skeleton: 'forearm_hand',
    defaultFace: 'front',
    subParts: [
      {
        id: 'brachioradialis',
        hex: '#06B6D4',
        name: t('Brachioradialis', 'العضدية الكعبرية', 'Brachioradiale', 'Brachioradial', 'Brachioradialis'),
        origin: t('Lateral supracondylar ridge of humerus', 'الحافة الوحشية السفلى للعضد', 'Cresta sopracondiloidea laterale', 'Crete supracondylienne laterale', 'Humerus-Aussenkante'),
        insertion: t('Styloid process of radius', 'النهاية السفلية للكعبرة', 'Processo stiloideo del radio', 'Styloide radiale', 'Processus styloideus radii'),
        action: t('Hammer-grip elbow flexion', 'ثني المرفق بقبضة محايدة (المطرقة)', 'Flessione gomito in presa neutra', 'Flexion coude prise marteau', 'Hammergriff-Beugung'),
        meshes: [
          { id: 'brachiorad_belly', hex: '#06B6D4', points: [[-0.08, 0.34, 0.05], [-0.14, 0.11, 0.10], [-0.11, -0.22, 0.08], [-0.07, -0.52, 0.04]], radiusX: 0.08, radiusZ: 0.056, bellyCenter: 0.36 },
        ],
      },
      {
        id: 'wrist_flexors',
        hex: '#22C55E',
        name: t('Wrist Flexors (Flexor Carpi)', 'ثانيات الرسغ', 'Flessori del Polso', 'Flechisseurs du Poignet', 'Handgelenkbeuger'),
        origin: t('Medial epicondyle of humerus', 'اللقيمة الإنسية للعضد', 'Epicondilo mediale', 'Epicondyle medial', 'Epicondylus medialis'),
        insertion: t('Palmar metacarpals & carpals', 'عظام كف اليد', 'Metacarpi palmari', 'Metacarpiens palmaires', 'Mittelhandknochen'),
        action: t('Wrist flexion & grip strength', 'ثني الرسغ وقوة القبضة', 'Flessione del polso e presa', 'Flexion du poignet et grip', 'Beugen & Griffkraft'),
        meshes: [
          { id: 'flexor_belly', hex: '#22C55E', points: [[0.09, 0.24, 0.06], [0.06, -0.02, 0.11], [0.02, -0.34, 0.09], [0.0, -0.58, 0.05]], radiusX: 0.082, radiusZ: 0.058, bellyCenter: 0.35 },
        ],
      },
      {
        id: 'wrist_extensors',
        hex: '#F97316',
        name: t('Wrist Extensors', 'باسطات الرسغ', 'Estensori del Polso', 'Extenseurs du Poignet', 'Handgelenkstrecker'),
        origin: t('Lateral epicondyle of humerus', 'اللقيمة الوحشية للعضد', 'Epicondilo laterale', 'Epicondyle lateral', 'Epicondylus lateralis'),
        insertion: t('Dorsal metacarpals & phalanges', 'ظهر كف اليد والأصابع', 'Metacarpi dorsali e falangi', 'Face dorsale des doigts', 'Handruecken & Finger'),
        action: t('Wrist extension & finger opening', 'مد الرسغ للخلف وثبات القبضة', 'Estensione del polso', 'Extension du poignet', 'Streckung des Handgelenks'),
        meshes: [
          { id: 'ext_belly', hex: '#F97316', points: [[-0.07, 0.23, -0.05], [-0.04, -0.04, -0.10], [-0.01, -0.35, -0.08], [0.0, -0.57, -0.04]], radiusX: 0.078, radiusZ: 0.054, bellyCenter: 0.36 },
        ],
      },
      {
        id: 'pronator_teres',
        hex: '#EC4899',
        name: t('Pronator Teres', 'الكابة المدورة', 'Pronatore Rotondo', 'Rond Pronateur', 'Pronator Teres'),
        origin: t('Medial epicondyle & coronoid ulna', 'اللقيمة الإنسية والزند', 'Epicondilo mediale', 'Epicondyle medial', 'Epicondylus medialis'),
        insertion: t('Mid-lateral radius', 'منتصف الكعبرة', 'Radio medio laterale', 'Radius moyen', 'Mittlerer Radius'),
        action: t('Forearm pronation', 'تدوير الساعد للداخل', 'Pronazione dell avambraccio', 'Pronation de l avant-bras', 'Unterarm-Einwaertsdrehung'),
        meshes: [
          { id: 'pron_belly', hex: '#EC4899', points: [[0.09, 0.24, 0.06], [0.01, 0.14, 0.09], [-0.08, 0.04, 0.05]], radiusX: 0.048, radiusZ: 0.034, bellyCenter: 0.5 },
        ],
      },
    ],
  },

  gluteal: {
    muscle: 'gluteal',
    skeleton: 'pelvis_thigh',
    defaultFace: 'back',
    subParts: [
      {
        id: 'gluteus_maximus',
        hex: '#FB7185',
        name: t('Gluteus Maximus', 'الألوية الكبرى', 'Grande Gluteo', 'Grand Fessier', 'Gluteus Maximus'),
        origin: t('Posterior ilium, sacrum & coccyx', 'الحرقفة الخلفية والعجز', 'Ileo posteriore e sacro', 'Ilium posterieur et sacrum', 'Darmbein & Kreuzbein'),
        insertion: t('Gluteal tuberosity & IT band', 'عظم الفخذ والشريط الحرقفي', 'Tuberosita glutea e fascia lata', 'Femur et bandelette ilio-tibiale', 'Femur & Tractus iliotibialis'),
        action: t('Hip extension & external rotation (squats & hip thrusts)', 'مد الورك للخلف (السكوات والهيب ثرست)', 'Estensione dell anca', 'Extension de la hanche', 'Hueftstreckung'),
        meshes: [
          { id: 'gmax_l', hex: '#FB7185', points: [[-0.08, 0.58, -0.11], [-0.19, 0.45, -0.17], [-0.24, 0.30, -0.10]], radiusX: 0.145, radiusZ: 0.09, bellyCenter: 0.48 },
          { id: 'gmax_r', hex: '#FB7185', points: [[0.08, 0.58, -0.11], [0.19, 0.45, -0.17], [0.24, 0.30, -0.10]], radiusX: 0.145, radiusZ: 0.09, bellyCenter: 0.48 },
        ],
      },
      {
        id: 'gluteus_medius',
        hex: '#3B82F6',
        name: t('Gluteus Medius', 'الألوية الوسطى', 'Medio Gluteo', 'Moyen Fessier', 'Gluteus Medius'),
        origin: t('External iliac surface below crest', 'السطح الخارجي للحرقفة', 'Superficie iliaca esterna', 'Fosse iliaque externe', 'Aeusseres Darmbein'),
        insertion: t('Greater trochanter of femur', 'المدور الكبير للفخذ', 'Grande trocantere', 'Grand trochanter', 'Trochanter major'),
        action: t('Hip abduction & pelvic stability in single-leg stance', 'إبعاد الفخذ جانبياً وتثبيت الحوض', 'Abduzione e stabilita bacino', 'Abduction de la hanche', 'Hueftabduktion & Stabilitaet'),
        meshes: [
          { id: 'gmed_l', hex: '#3B82F6', points: [[-0.18, 0.65, -0.05], [-0.26, 0.56, -0.06], [-0.29, 0.44, -0.02]], radiusX: 0.088, radiusZ: 0.054, bellyCenter: 0.5 },
          { id: 'gmed_r', hex: '#3B82F6', points: [[0.18, 0.65, -0.05], [0.26, 0.56, -0.06], [0.29, 0.44, -0.02]], radiusX: 0.088, radiusZ: 0.054, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'gluteus_minimus',
        hex: '#22C55E',
        name: t('Gluteus Minimus', 'الألوية الصغرى', 'Piccolo Gluteo', 'Petit Fessier', 'Gluteus Minimus'),
        origin: t('Deep external ilium', 'الحرقفة العميقة', 'Ileo profondo', 'Ilium profond', 'Tiefe Darmbeinflaeche'),
        insertion: t('Anterior greater trochanter', 'المدور الكبير الأمامي', 'Grande trocantere anteriore', 'Grand trochanter anterieur', 'Vorderer Trochanter major'),
        action: t('Hip abduction & internal rotation', 'التبعيد والتدوير الداخلي للورك', 'Abduzione e rotazione interna', 'Abduction et rotation interne', 'Abduktion & Innenrotation'),
        meshes: [
          { id: 'gmin_l', hex: '#22C55E', points: [[-0.21, 0.57, -0.01], [-0.27, 0.49, 0.0], [-0.29, 0.44, 0.02]], radiusX: 0.056, radiusZ: 0.036, bellyCenter: 0.5 },
          { id: 'gmin_r', hex: '#22C55E', points: [[0.21, 0.57, -0.01], [0.27, 0.49, 0.0], [0.29, 0.44, 0.02]], radiusX: 0.056, radiusZ: 0.036, bellyCenter: 0.5 },
        ],
      },
      {
        id: 'piriformis',
        hex: '#F59E0B',
        name: t('Piriformis', 'الكمثرية', 'Piriforme', 'Piriforme', 'Piriformis'),
        origin: t('Anterior sacrum', 'العجز الأمامي', 'Sacro anteriore', 'Face anterieure du sacrum', 'Kreuzbein-Vorderflaeche'),
        insertion: t('Superior border of greater trochanter', 'أعلى المدور الكبير', 'Margine superiore trocantere', 'Bord superieur grand trochanter', 'Oberer Trochanter major'),
        action: t('External rotation & deep hip stabilization', 'التدوير الخارجي وتثبيت مفصل الورك', 'Extrarotazione anca', 'Rotation externe de hanche', 'Tiefe Aussenrotation'),
        meshes: [
          { id: 'piri_l', hex: '#F59E0B', points: [[-0.08, 0.48, -0.06], [-0.18, 0.45, -0.05], [-0.28, 0.44, -0.02]], radiusX: 0.044, radiusZ: 0.03, bellyCenter: 0.45 },
          { id: 'piri_r', hex: '#F59E0B', points: [[0.08, 0.48, -0.06], [0.18, 0.45, -0.05], [0.28, 0.44, -0.02]], radiusX: 0.044, radiusZ: 0.03, bellyCenter: 0.45 },
        ],
      },
    ],
  },

  quadriceps: {
    muscle: 'quadriceps',
    skeleton: 'pelvis_thigh',
    defaultFace: 'front',
    subParts: [
      {
        id: 'rectus_femoris',
        hex: '#22C55E',
        name: t('Rectus Femoris', 'الفخذية المستقيمة', 'Retto Femorale', 'Droit Femoral', 'Rectus Femoris'),
        origin: t('Anterior inferior iliac spine (AIIS)', 'الشوكة الحرقفية الأمامية السفلية', 'Spina iliaca anteriore inferiore', 'Epine iliaque antero-inferieure', 'Spina iliaca ant. inferior'),
        insertion: t('Patella & tibial tuberosity', 'الرضفة والحدبة الظنبوبية', 'Rotula e tuberosita tibiale', 'Patella et tuberosite tibiale', 'Kniescheibe & Tibia'),
        action: t('Knee extension & hip flexion', 'مد الركبة وثني الورك', 'Estensione ginocchio e flessione anca', 'Extension genou et flexion hanche', 'Kniestreckung & Hueftbeugung'),
        meshes: [
          { id: 'rf_l', hex: '#22C55E', points: [[-0.22, 0.48, 0.11], [-0.21, 0.10, 0.16], [-0.18, -0.35, 0.14], [-0.17, -0.62, 0.08]], radiusX: 0.068, radiusZ: 0.052, bellyCenter: 0.44 },
          { id: 'rf_r', hex: '#22C55E', points: [[0.22, 0.48, 0.11], [0.21, 0.10, 0.16], [0.18, -0.35, 0.14], [0.17, -0.62, 0.08]], radiusX: 0.068, radiusZ: 0.052, bellyCenter: 0.44 },
        ],
      },
      {
        id: 'vastus_lateralis',
        hex: '#EF4444',
        name: t('Vastus Lateralis (Outer Sweep)', 'المتسعة الوحشية (الخارجية)', 'Vasto Laterale', 'Vaste Externe', 'Vastus Lateralis'),
        origin: t('Greater trochanter & linea aspera', 'المدور الكبير للفخذ', 'Grande trocantere e linea aspra', 'Grand trochanter et ligne apre', 'Trochanter major & Femur'),
        insertion: t('Lateral patella & quadriceps tendon', 'الرضفة والوتر الرباعي', 'Rotula laterale', 'Patella laterale', 'Laterale Kniescheibe'),
        action: t('Primary knee extension power', 'قوة مد الركبة الخارجية', 'Potente estensione ginocchio', 'Extension puissante du genou', 'Hauptstrecker Knie'),
        meshes: [
          { id: 'vl_l', hex: '#EF4444', points: [[-0.29, 0.36, 0.03], [-0.31, 0.04, 0.07], [-0.24, -0.34, 0.08], [-0.18, -0.58, 0.08]], radiusX: 0.076, radiusZ: 0.064, bellyCenter: 0.44 },
          { id: 'vl_r', hex: '#EF4444', points: [[0.29, 0.36, 0.03], [0.31, 0.04, 0.07], [0.24, -0.34, 0.08], [0.18, -0.58, 0.08]], radiusX: 0.076, radiusZ: 0.064, bellyCenter: 0.44 },
        ],
      },
      {
        id: 'vastus_medialis',
        hex: '#3B82F6',
        name: t('Vastus Medialis (VMO Teardrop)', 'المتسعة الإنسية (الدمعة)', 'Vasto Mediale (VMO)', 'Vaste Interne (VMO)', 'Vastus Medialis (VMO)'),
        origin: t('Medial linea aspera of femur', 'الخط الخشن الإنسي للفخذ', 'Linea aspra mediale', 'Ligne apre mediale', 'Medialer Oberschenkelschaft'),
        insertion: t('Medial patella & patellar tendon', 'الحافة الإنسية للرضفة', 'Rotula mediale', 'Patella mediale', 'Mediale Kniescheibe'),
        action: t('Final knee lockout & patellar tracking', 'تثبيت الركبة وحماية مسار الرضفة', 'Blocco finale e stabilita rotula', 'Verrouillage final du genou', 'Endstreckung & Patellafuehrung'),
        meshes: [
          { id: 'vm_l', hex: '#3B82F6', points: [[-0.17, 0.22, 0.06], [-0.13, -0.14, 0.11], [-0.12, -0.40, 0.11], [-0.16, -0.58, 0.08]], radiusX: 0.066, radiusZ: 0.054, bellyCenter: 0.62 },
          { id: 'vm_r', hex: '#3B82F6', points: [[0.17, 0.22, 0.06], [0.13, -0.14, 0.11], [0.12, -0.40, 0.11], [0.16, -0.58, 0.08]], radiusX: 0.066, radiusZ: 0.054, bellyCenter: 0.62 },
        ],
      },
      {
        id: 'vastus_intermedius',
        hex: '#F59E0B',
        name: t('Vastus Intermedius', 'المتسعة الوسطى العميقة', 'Vasto Intermedio', 'Vaste Intermediaire', 'Vastus Intermedius'),
        origin: t('Anterior & lateral femoral shaft', 'أمام عظم الفخذ', 'Diafisi femorale anteriore', 'Diaphyse femorale anterieure', 'Vorderer Femurschaft'),
        insertion: t('Base of patella via deep tendon', 'قاعدة الرضفة', 'Base della rotula', 'Base de la patella', 'Patellabasis'),
        action: t('Deep knee extension support', 'مد الركبة العميق', 'Estensione profonda ginocchio', 'Extension profonde du genou', 'Tiefe Kniestreckung'),
        meshes: [
          { id: 'vi_l', hex: '#F59E0B', points: [[-0.22, 0.30, 0.04], [-0.21, 0.0, 0.08], [-0.18, -0.38, 0.08]], radiusX: 0.058, radiusZ: 0.042, bellyCenter: 0.5 },
          { id: 'vi_r', hex: '#F59E0B', points: [[0.22, 0.30, 0.04], [0.21, 0.0, 0.08], [0.18, -0.38, 0.08]], radiusX: 0.058, radiusZ: 0.042, bellyCenter: 0.5 },
        ],
      },
    ],
  },

  hamstring: {
    muscle: 'hamstring',
    skeleton: 'pelvis_thigh',
    defaultFace: 'back',
    subParts: [
      {
        id: 'biceps_femoris',
        hex: '#3B82F6',
        name: t('Biceps Femoris (Lateral)', 'الفخذية ذات الرأسين (الخارجية)', 'Bicipite Femorale', 'Biceps Femoral', 'Biceps Femoris'),
        origin: t('Ischial tuberosity & linea aspera', 'الورك وعظم الفخذ', 'Tuberosita ischiatica e femore', 'Ischion et femur', 'Sitzbein & Femur'),
        insertion: t('Head of fibula & lateral tibia', 'رأس الشظية', 'Testa del perone', 'Tete de la fibula', 'Wadenbeinkoepfchen'),
        action: t('Knee flexion, hip extension & lateral rotation', 'ثني الركبة ومد الورك', 'Flessione ginocchio e estensione anca', 'Flexion genou et extension hanche', 'Kniebeugung & Hueftstreckung'),
        meshes: [
          { id: 'bf_l', hex: '#3B82F6', points: [[-0.14, 0.36, -0.09], [-0.23, 0.04, -0.12], [-0.24, -0.36, -0.09], [-0.22, -0.64, -0.04]], radiusX: 0.072, radiusZ: 0.06, bellyCenter: 0.45 },
          { id: 'bf_r', hex: '#3B82F6', points: [[0.14, 0.36, -0.09], [0.23, 0.04, -0.12], [0.24, -0.36, -0.09], [0.22, -0.64, -0.04]], radiusX: 0.072, radiusZ: 0.06, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'semitendinosus',
        hex: '#22C55E',
        name: t('Semitendinosus (Medial Superficial)', 'نصف الوترية', 'Semitendinoso', 'Semi-tendineux', 'Semitendinosus'),
        origin: t('Ischial tuberosity', 'الحدبة الإسكية', 'Tuberosita ischiatica', 'Tuberosite ischiatique', 'Sitzbeinhöcker'),
        insertion: t('Medial proximal tibia (pes anserinus)', 'الظنبوب الإنسي العلوي', 'Tibia mediale prossimale', 'Tibia medial superieur', 'Mediale Tibia (Pes anserinus)'),
        action: t('Knee flexion & hip extension', 'ثني الركبة ومد الورك', 'Flessione ginocchio e estensione anca', 'Flexion genou et extension hanche', 'Kniebeugung & Hueftstreckung'),
        meshes: [
          { id: 'st_l', hex: '#22C55E', points: [[-0.12, 0.36, -0.09], [-0.14, 0.06, -0.12], [-0.12, -0.36, -0.08], [-0.11, -0.64, 0.0]], radiusX: 0.062, radiusZ: 0.052, bellyCenter: 0.38 },
          { id: 'st_r', hex: '#22C55E', points: [[0.12, 0.36, -0.09], [0.14, 0.06, -0.12], [0.12, -0.36, -0.08], [0.11, -0.64, 0.0]], radiusX: 0.062, radiusZ: 0.052, bellyCenter: 0.38 },
        ],
      },
      {
        id: 'semimembranosus',
        hex: '#F97316',
        name: t('Semimembranosus (Medial Deep)', 'نصف الغشائية', 'Semimembranoso', 'Semi-membraneux', 'Semimembranosus'),
        origin: t('Ischial tuberosity', 'الحدبة الإسكية', 'Tuberosita ischiatica', 'Tuberosite ischiatique', 'Sitzbeinhoecker'),
        insertion: t('Posterior medial tibial condyle', 'اللقمة الإنسية الخلفية للظنبوب', 'Condilo tibiale mediale', 'Condyle tibial medial', 'Medialer Tibiakondylus'),
        action: t('Knee flexion, hip extension & internal rotation', 'ثني الركبة وتدوير الساق داخلياً', 'Flessione e rotazione interna', 'Flexion et rotation interne', 'Beugung & Innenrotation'),
        meshes: [
          { id: 'sm_l', hex: '#F97316', points: [[-0.14, 0.30, -0.06], [-0.14, -0.06, -0.09], [-0.13, -0.42, -0.07], [-0.13, -0.62, -0.03]], radiusX: 0.065, radiusZ: 0.048, bellyCenter: 0.6 },
          { id: 'sm_r', hex: '#F97316', points: [[0.14, 0.30, -0.06], [0.14, -0.06, -0.09], [0.13, -0.42, -0.07], [0.13, -0.62, -0.03]], radiusX: 0.065, radiusZ: 0.048, bellyCenter: 0.6 },
        ],
      },
    ],
  },

  adductors: {
    muscle: 'adductors',
    skeleton: 'pelvis_thigh',
    defaultFace: 'front',
    subParts: [
      {
        id: 'adductor_magnus',
        hex: '#8B5CF6',
        name: t('Adductor Magnus', 'المقربة الكبرى', 'Adduttore Grande', 'Grand Adducteur', 'Adductor Magnus'),
        origin: t('Pubis & ischial tuberosity', 'عظم العانة والإسك', 'Pube e ischio', 'Pubis et ischion', 'Scham- & Sitzbein'),
        insertion: t('Linea aspera & adductor tubercle of femur', 'الفخذ الإنسي', 'Linea aspra e tubercolo adduttore', 'Femur medial', 'Medialer Femur'),
        action: t('Thigh adduction & deep hip extension (squat depth)', 'تقريب الفخذ والمساعدة في صعود السكوات', 'Adduzione ed estensione anca', 'Adduction et extension de hanche', 'Adduktion & Hueftstreckung'),
        meshes: [
          { id: 'amag_l', hex: '#8B5CF6', points: [[-0.08, 0.36, -0.02], [-0.13, 0.05, -0.03], [-0.15, -0.26, -0.02]], radiusX: 0.084, radiusZ: 0.062, bellyCenter: 0.45 },
          { id: 'amag_r', hex: '#8B5CF6', points: [[0.08, 0.36, -0.02], [0.13, 0.05, -0.03], [0.15, -0.26, -0.02]], radiusX: 0.084, radiusZ: 0.062, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'adductor_longus',
        hex: '#EC4899',
        name: t('Adductor Longus', 'المقربة الطويلة', 'Adduttore Lungo', 'Long Adducteur', 'Adductor Longus'),
        origin: t('Anterior body of pubis', 'جسم العانة الأمامي', 'Corpo del pube', 'Pubis anterieur', 'Vorderes Schambein'),
        insertion: t('Middle third of linea aspera', 'منتصف الفخذ', 'Terzo medio linea aspra', 'Tiers moyen femoral', 'Mittlerer Femurschaft'),
        action: t('Thigh adduction & flexion', 'تقريب وثني الفخذ', 'Adduzione e flessione coscia', 'Adduction et flexion de cuisse', 'Adduktion & Beugung'),
        meshes: [
          { id: 'along_l', hex: '#EC4899', points: [[-0.06, 0.40, 0.06], [-0.11, 0.18, 0.06], [-0.17, -0.06, 0.04]], radiusX: 0.058, radiusZ: 0.044, bellyCenter: 0.45 },
          { id: 'along_r', hex: '#EC4899', points: [[0.06, 0.40, 0.06], [0.11, 0.18, 0.06], [0.17, -0.06, 0.04]], radiusX: 0.058, radiusZ: 0.044, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'gracilis',
        hex: '#22C55E',
        name: t('Gracilis', 'العضلة الرشيقة', 'Gracile', 'Droit Interne (Gracilis)', 'Musculus gracilis'),
        origin: t('Inferior pubic ramus', 'الفرع السفلي للعانة', 'Ramo inferiore del pube', 'Branche ischio-pubienne', 'Unterer Schambeinast'),
        insertion: t('Medial proximal tibia', 'الظنبوب الإنسي العلوي', 'Tibia mediale prossimale', 'Tibia medial superieur', 'Mediale Tibia'),
        action: t('Hip adduction & knee flexion', 'تقريب الفخذ وثني الركبة', 'Adduzione anca e flessione ginocchio', 'Adduction et flexion genou', 'Adduktion & Kniebeugung'),
        meshes: [
          { id: 'grac_l', hex: '#22C55E', points: [[-0.06, 0.38, 0.04], [-0.07, 0.0, 0.03], [-0.09, -0.40, 0.02], [-0.11, -0.64, 0.01]], radiusX: 0.036, radiusZ: 0.032, bellyCenter: 0.36 },
          { id: 'grac_r', hex: '#22C55E', points: [[0.06, 0.38, 0.04], [0.07, 0.0, 0.03], [0.09, -0.40, 0.02], [0.11, -0.64, 0.01]], radiusX: 0.036, radiusZ: 0.032, bellyCenter: 0.36 },
        ],
      },
      {
        id: 'pectineus',
        hex: '#F59E0B',
        name: t('Pectineus', 'العضلة العانية', 'Pettineo', 'Pectine', 'Musculus pectineus'),
        origin: t('Pectineal line of pubis', 'الخط المشطي للعانة', 'Cresta pettinea del pube', 'Crete pectinee pubienne', 'Pecten ossis pubis'),
        insertion: t('Pectineal line of femur', 'أعلى الفخذ الإنسي', 'Linea pettinea femorale', 'Ligne pectinee femorale', 'Proximaler Femur'),
        action: t('Hip flexion & adduction', 'ثني وتقريب الورك', 'Flessione e adduzione anca', 'Flexion et adduction', 'Hueftbeugung & Adduktion'),
        meshes: [
          { id: 'pect_l', hex: '#F59E0B', points: [[-0.08, 0.44, 0.06], [-0.14, 0.35, 0.05], [-0.21, 0.25, 0.02]], radiusX: 0.045, radiusZ: 0.032, bellyCenter: 0.5 },
          { id: 'pect_r', hex: '#F59E0B', points: [[0.08, 0.44, 0.06], [0.14, 0.35, 0.05], [0.21, 0.25, 0.02]], radiusX: 0.045, radiusZ: 0.032, bellyCenter: 0.5 },
        ],
      },
    ],
  },

  'hip-flexors': {
    muscle: 'hip-flexors',
    skeleton: 'pelvis_thigh',
    defaultFace: 'front',
    subParts: [
      {
        id: 'psoas_major',
        hex: '#F59E0B',
        name: t('Psoas Major', 'القطنية الكبرى', 'Grande Psoas', 'Grand Psoas', 'Psoas Major'),
        origin: t('T12–L5 lumbar vertebrae', 'الفقرات القطنية T12–L5', 'Vertebre T12-L5', 'Vertebres T12-L5', 'Brust-/Lendenwirbel T12–L5'),
        insertion: t('Lesser trochanter of femur', 'المدور الصغير للفخذ', 'Piccolo trocantere', 'Petit trochanter', 'Trochanter minor'),
        action: t('Primary hip flexion & lumbar posture', 'ثني الورك الأساسي وتثبيت الفقرات', 'Flessione primaria dell anca', 'Flexion principale de hanche', 'Haupt-Hueftbeuger'),
        meshes: [
          { id: 'psoas_l', hex: '#F59E0B', points: [[-0.06, 0.78, 0.02], [-0.14, 0.54, 0.07], [-0.20, 0.33, 0.03]], radiusX: 0.055, radiusZ: 0.045, bellyCenter: 0.45 },
          { id: 'psoas_r', hex: '#F59E0B', points: [[0.06, 0.78, 0.02], [0.14, 0.54, 0.07], [0.20, 0.33, 0.03]], radiusX: 0.055, radiusZ: 0.045, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'iliacus',
        hex: '#EF4444',
        name: t('Iliacus', 'الحرقفية', 'Iliaco', 'Iliaque', 'Musculus iliacus'),
        origin: t('Iliac fossa of pelvis', 'الحفرة الحرقفية للحوض', 'Fossa iliaca', 'Fosse iliaque interne', 'Fossa iliaca'),
        insertion: t('Lesser trochanter with psoas', 'المدور الصغير للفخذ', 'Piccolo trocantere', 'Petit trochanter', 'Trochanter minor'),
        action: t('Powerful hip flexion', 'ثني مفصل الورك', 'Flessione dell anca', 'Flexion de hanche', 'Hueftbeugung'),
        meshes: [
          { id: 'il_l', hex: '#EF4444', points: [[-0.22, 0.62, 0.04], [-0.19, 0.48, 0.09], [-0.20, 0.33, 0.04]], radiusX: 0.062, radiusZ: 0.036, bellyCenter: 0.45 },
          { id: 'il_r', hex: '#EF4444', points: [[0.22, 0.62, 0.04], [0.19, 0.48, 0.09], [0.20, 0.33, 0.04]], radiusX: 0.062, radiusZ: 0.036, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'tensor_fasciae_latae',
        hex: '#06B6D4',
        name: t('Tensor Fasciae Latae (TFL)', 'موترة اللفافة العريضة', 'Tensore della Fascia Lata', 'Tenseur du Fascia Lata', 'Tensor Fasciae Latae'),
        origin: t('Anterior iliac crest & ASIS', 'الشوكة الحرقفية الأمامية العليا', 'Spina iliaca anteriore superiore', 'Epine iliaque antero-superieure', 'Spina iliaca ant. superior'),
        insertion: t('Iliotibial tract (IT band)', 'الشريط الحرقفي الظنبوبي', 'Tratto ileotibiale', 'Tractus ilio-tibial', 'Tractus iliotibialis'),
        action: t('Hip flexion, abduction & lateral knee stability', 'ثني وتبعيد الورك وتثبيت الركبة', 'Flessione, abduzione e stabilita', 'Flexion, abduction et stabilite', 'Beugung & IT-Band-Spannung'),
        meshes: [
          { id: 'tfl_l', hex: '#06B6D4', points: [[-0.27, 0.56, 0.06], [-0.31, 0.38, 0.06], [-0.30, 0.18, 0.04]], radiusX: 0.052, radiusZ: 0.042, bellyCenter: 0.45 },
          { id: 'tfl_r', hex: '#06B6D4', points: [[0.27, 0.56, 0.06], [0.31, 0.38, 0.06], [0.30, 0.18, 0.04]], radiusX: 0.052, radiusZ: 0.042, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'sartorius',
        hex: '#22C55E',
        name: t('Sartorius', 'العضلة الخياطية', 'Sartorio', 'Sartorius', 'Musculus sartorius'),
        origin: t('Anterior superior iliac spine (ASIS)', 'الشوكة الحرقفية الأمامية', 'Spina iliaca anteriore superiore', 'Epine iliaque antero-superieure', 'Spina iliaca ant. superior'),
        insertion: t('Superior medial tibia', 'أعلى الظنبوب الإنسي', 'Tibia mediale prossimale', 'Tibia medial superieur', 'Mediale Tibia'),
        action: t('Hip flexion, abduction & external rotation', 'ثني وتبعيد وتدوير الورك للخارج', 'Flessione e extrarotazione', 'Flexion et rotation externe', 'Beugung & Aussenrotation'),
        meshes: [
          { id: 'sart_l', hex: '#22C55E', points: [[-0.26, 0.55, 0.08], [-0.18, 0.22, 0.14], [-0.11, -0.22, 0.10], [-0.11, -0.62, 0.02]], radiusX: 0.032, radiusZ: 0.026, bellyCenter: 0.46 },
          { id: 'sart_r', hex: '#22C55E', points: [[0.26, 0.55, 0.08], [0.18, 0.22, 0.14], [0.11, -0.22, 0.10], [0.11, -0.62, 0.02]], radiusX: 0.032, radiusZ: 0.026, bellyCenter: 0.46 },
        ],
      },
    ],
  },

  calves: {
    muscle: 'calves',
    skeleton: 'lower_leg',
    defaultFace: 'back',
    subParts: [
      {
        id: 'gastroc_medial',
        hex: '#10B981',
        name: t('Gastrocnemius — Medial Head', 'السمانة — الرأس الإنسي', 'Gastrocnemio — Capo Mediale', 'Jumeau Interne', 'Gastrocnemius — Medial'),
        origin: t('Medial femoral condyle', 'اللقمة الإنسية للفخذ', 'Condilo femorale mediale', 'Condyle femoral medial', 'Medialer Femurkondylus'),
        insertion: t('Calcaneus via Achilles tendon', 'عظم الكعب عبر وتر العرقوب', 'Calcagno (tendine d Achille)', 'Calcaneum via tendon d Achille', 'Fersenbein (Achillessehne)'),
        action: t('Standing ankle plantarflexion & knee stability', 'دفع القدم لأسفل وتشكيل تقوس السمانة الداخلي', 'Flessione plantare caviglia', 'Extension de cheville jambe tendue', 'Fussstreckung (Wadenheben stehend)'),
        meshes: [
          { id: 'gmed_calf', hex: '#10B981', points: [[0.06, 0.54, -0.05], [0.09, 0.28, -0.13], [0.04, 0.02, -0.12], [0.0, -0.35, -0.09]], radiusX: 0.075, radiusZ: 0.065, bellyCenter: 0.35 },
        ],
      },
      {
        id: 'gastroc_lateral',
        hex: '#3B82F6',
        name: t('Gastrocnemius — Lateral Head', 'السمانة — الرأس الجانبي', 'Gastrocnemio — Capo Laterale', 'Jumeau Externe', 'Gastrocnemius — Lateral'),
        origin: t('Lateral femoral condyle', 'اللقمة الوحشية للفخذ', 'Condilo femorale laterale', 'Condyle femoral lateral', 'Lateraler Femurkondylus'),
        insertion: t('Calcaneus via Achilles tendon', 'عظم الكعب عبر وتر العرقوب', 'Calcagno (tendine d Achille)', 'Calcaneum via tendon d Achille', 'Fersenbein (Achillessehne)'),
        action: t('Ankle plantarflexion & explosive push-off', 'دفع القدم والقوة الانفجارية للقفز والعدو', 'Flessione plantare e spinta', 'Propulsion et flexion plantaire', 'Abstoss & Sprungkraft'),
        meshes: [
          { id: 'glat_calf', hex: '#3B82F6', points: [[-0.07, 0.54, -0.05], [-0.09, 0.28, -0.12], [-0.04, 0.04, -0.11], [0.0, -0.35, -0.09]], radiusX: 0.07, radiusZ: 0.062, bellyCenter: 0.35 },
        ],
      },
      {
        id: 'soleus',
        hex: '#F97316',
        name: t('Soleus', 'العضلة النعلية', 'Soleo', 'Soleaire', 'Musculus soleus'),
        origin: t('Posterior fibula & soleal line of tibia', 'الشظية والظنبوب الخلفي', 'Perone e tibia posteriori', 'Fibula et tibia posterieurs', 'Waden- & Schienbein rueckseitig'),
        insertion: t('Calcaneus via Achilles tendon', 'وتر العرقوب وعظم الكعب', 'Calcagno', 'Calcaneum', 'Fersenbein'),
        action: t('Plantarflexion (especially bent-knee seated calf raise)', 'تعمل بقوة عند ثني الركبة (سمانة جالس)', 'Flessione plantare a ginocchio flesso', 'Extension cheville genou flechi', 'Sitzendes Wadenheben'),
        meshes: [
          { id: 'soleus_belly', hex: '#F97316', points: [[0.0, 0.36, -0.04], [0.0, 0.02, -0.09], [0.0, -0.32, -0.08], [0.0, -0.58, -0.09]], radiusX: 0.105, radiusZ: 0.055, bellyCenter: 0.45 },
        ],
      },
      {
        id: 'achilles_tendon',
        hex: '#E2E8F0',
        name: t('Achilles Tendon', 'وتر أخيل (العرقوب)', 'Tendine d Achille', 'Tendon d Achille', 'Achillessehne'),
        origin: t('Gastrocnemius & soleus aponeurosis', 'اندماج السمانة والنعلية', 'Unione gastrocnemio e soleo', 'Jonction triceps sural', 'Wadenmuskulatur'),
        insertion: t('Posterior calcaneus (heel bone)', 'الجهة الخلفية لعظم الكعب', 'Tuberosita del calcagno', 'Tuberosite calcaneenne', 'Fersenbeinhoecker'),
        action: t('Elastic energy storage & force transfer to foot', 'نقل القوة وتخزين الطاقة المرنة للجري والقفز', 'Trasferisce forza al piede', 'Transmission de force au pied', 'Kraftuebertragung auf den Fuss'),
        meshes: [
          { id: 'achilles_cord', hex: '#E2E8F0', points: [[0.0, 0.02, -0.10], [0.0, -0.32, -0.105], [0.0, -0.65, -0.10]], radiusX: 0.032, radiusZ: 0.026, materialKind: 'tendon', bellyCenter: 0.35 },
        ],
      },
    ],
  },

  tibialis: {
    muscle: 'tibialis',
    skeleton: 'lower_leg',
    defaultFace: 'front',
    subParts: [
      {
        id: 'tibialis_anterior',
        hex: '#38BDF8',
        name: t('Tibialis Anterior', 'الظنبوبية الأمامية', 'Tibiale Anteriore', 'Tibial Anterieur', 'Tibialis Anterior'),
        origin: t('Lateral condyle & upper tibia', 'أعلى الساق الأمامية الوحشية', 'Tibia prossimale laterale', 'Tibia superieur lateral', 'Oberes Schienbein'),
        insertion: t('Medial cuneiform & 1st metatarsal', 'العظم الإسفيني الإنسي بالقدم', 'Primo metatarso e cuneiforme', '1er metatarsien et cuneiforme', 'Fusswurzel & 1. Mittelfuss'),
        action: t('Ankle dorsiflexion & foot arch inversion', 'رفع مشط القدم للأعلى ومنع ألم الساق', 'Dorsiflessione caviglia', 'Flexion dorsale du pied', 'Fusshebung (Dorsalextension)'),
        meshes: [
          { id: 'ta_belly', hex: '#38BDF8', points: [[-0.04, 0.44, 0.05], [-0.05, 0.14, 0.09], [-0.01, -0.26, 0.07], [0.05, -0.64, 0.06]], radiusX: 0.062, radiusZ: 0.048, bellyCenter: 0.36 },
        ],
      },
      {
        id: 'extensor_digitorum_longus',
        hex: '#22C55E',
        name: t('Extensor Digitorum Longus', 'باسطة الأصابع الطويلة', 'Estensore Lungo delle Dita', 'Long Extenseur des Orteils', 'Langer Zehenstrecker'),
        origin: t('Anterior fibula & interosseous membrane', 'الشظية الأمامية', 'Perone anteriore', 'Fibula anterieure', 'Vorderes Wadenbein'),
        insertion: t('Dorsal phalanges of toes 2–5', 'أصابع القدم ٢-٥', 'Falangi dita 2-5', 'Orteils 2 a 5', 'Zehen 2–5'),
        action: t('Toe extension & ankle dorsiflexion', 'رفع أصابع القدم والمشط', 'Estensione dita e caviglia', 'Extension des orteils', 'Zehenstreckung & Fusshebung'),
        meshes: [
          { id: 'edl_belly', hex: '#22C55E', points: [[-0.08, 0.40, 0.02], [-0.09, 0.08, 0.07], [-0.06, -0.34, 0.06], [-0.02, -0.64, 0.10]], radiusX: 0.044, radiusZ: 0.036, bellyCenter: 0.38 },
        ],
      },
      {
        id: 'fibularis_longus',
        hex: '#A855F7',
        name: t('Fibularis (Peroneus) Longus', 'الشظوية الطويلة', 'Peroneo Lungo', 'Long Fibulaire', 'Fibularis Longus'),
        origin: t('Head & upper lateral fibula', 'رأس وجانب الشظية', 'Testa e diafisi del perone', 'Tete et face laterale fibula', 'Wadenbeinkoepfchen'),
        insertion: t('Base of 1st metatarsal (plantar)', 'أسفل مشط القدم', 'Base primo metatarso plantare', 'Plante 1er metatarsien', 'Fusssohle (1. Mittelfuss)'),
        action: t('Foot eversion & lateral ankle stability', 'تثبيت الكاحل الجانبي ومنع الالتواء', 'Eversione e stabilita caviglia', 'Eversion et stabilite cheville', 'Pronation & Sprunggelenkschutz'),
        meshes: [
          { id: 'fib_belly', hex: '#A855F7', points: [[-0.10, 0.42, -0.02], [-0.12, 0.10, -0.02], [-0.11, -0.30, -0.03], [-0.09, -0.60, -0.03]], radiusX: 0.045, radiusZ: 0.038, bellyCenter: 0.34 },
        ],
      },
    ],
  },
};
