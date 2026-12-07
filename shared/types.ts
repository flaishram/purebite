export type ScanSource = 'camera_photo' | 'barcode' | 'ble_sensor';

export type Verdict = 'safe' | 'caution' | 'avoid';

export type ItemCategory = 'packaged' | 'produce' | 'prepared_meal' | 'beverage';

export type FreshnessStatus = 'fresh' | 'consume_soon' | 'spoiled' | 'not_applicable';

export type Severity = 'low' | 'moderate' | 'high';

export type HealthConditionPreset =
  | 'diabetes_type_1'
  | 'diabetes_type_2'
  | 'hypertension'
  | 'high_cholesterol'
  | 'kidney_disease'
  | 'celiac_gluten'
  | 'lactose_intolerance'
  | 'pregnancy'
  | 'gerd_acid_reflux'
  | 'nut_allergy'
  | 'shellfish_allergy';

export interface HealthConditionOption {
  id: HealthConditionPreset;
  label: string;
  description: string;
}

export const HEALTH_CONDITION_PRESETS: HealthConditionOption[] = [
  {
    id: 'diabetes_type_1',
    label: 'Diabetes (Type 1)',
    description: 'Monitors added sugars, simple carbs, and glycemic load.',
  },
  {
    id: 'diabetes_type_2',
    label: 'Diabetes (Type 2)',
    description: 'Monitors added sugars, refined carbs, and glycemic impact.',
  },
  {
    id: 'hypertension',
    label: 'Hypertension (High BP)',
    description: 'Flags high sodium, cured meats, and salty additives.',
  },
  {
    id: 'high_cholesterol',
    label: 'High Cholesterol',
    description: 'Flags trans fats, hydrogenated oils, and high saturated fat.',
  },
  {
    id: 'kidney_disease',
    label: 'Kidney Disease',
    description: 'Flags high sodium, potassium, and phosphorus additives.',
  },
  {
    id: 'celiac_gluten',
    label: 'Celiac / Gluten Intolerance',
    description: 'Flags wheat, barley, rye, malt, and hidden gluten.',
  },
  {
    id: 'lactose_intolerance',
    label: 'Lactose Intolerance',
    description: 'Flags milk, whey, casein, lactose, and dairy derivatives.',
  },
  {
    id: 'pregnancy',
    label: 'Pregnancy',
    description: 'Flags unpasteurized items, high mercury, excess caffeine, and raw meats.',
  },
  {
    id: 'gerd_acid_reflux',
    label: 'Acid Reflux / GERD',
    description: 'Flags high acidity, heavy spice, excess fat, and carbonation.',
  },
  {
    id: 'nut_allergy',
    label: 'Tree Nut / Peanut Allergy',
    description: 'Strictly flags peanuts, tree nuts, and cross-contamination warnings.',
  },
  {
    id: 'shellfish_allergy',
    label: 'Shellfish Allergy',
    description: 'Strictly flags shrimp, crab, lobster, and mollusk derivatives.',
  },
];

export interface UserHealthProfile {
  userId: string;
  presetConditions: HealthConditionPreset[];
  customNotes: string;
  updatedAt?: string;
}

export interface HarmfulSubstance {
  name: string;
  severity: Severity;
  reason: string;
}

export interface FreshnessAssessment {
  status: FreshnessStatus;
  confidence: number;
  visualCues: string[];
}

export interface HealthImpactItem {
  condition: string;
  status: Verdict;
  explanation: string;
}

export interface AnalysisResult {
  itemName: string;
  category: ItemCategory;
  verdict: Verdict;
  freshness: FreshnessAssessment;
  harmfulSubstances: HarmfulSubstance[];
  healthImpact: HealthImpactItem[];
  summary: string;
  medicalDisclaimer: string;
}

export interface ScanHistoryRecord {
  id: string;
  userId: string;
  source: ScanSource;
  itemName: string;
  barcode?: string | null;
  verdict: Verdict;
  analysis: AnalysisResult;
  createdAt: string;
}

export interface AnalyzeItemRequest {
  source: ScanSource;
  barcode?: string;
  imageBase64?: string;
  mimeType?: string;
  sensorPayload?: Record<string, unknown>;
}
