export type Verdict = 'safe' | 'caution' | 'avoid';
export type ItemCategory = 'packaged' | 'produce' | 'prepared_meal' | 'beverage';
export type FreshnessStatus = 'fresh' | 'consume_soon' | 'spoiled' | 'not_applicable';
export type Severity = 'low' | 'moderate' | 'high';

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

export interface OpenFoodFactsProduct {
  productName: string;
  brands?: string;
  ingredientsText?: string;
  additivesTags: string[];
  allergensTags: string[];
  nutriments: {
    sugars100g?: number;
    sodium100g?: number;
    saturatedFat100g?: number;
    energyKcal100g?: number;
  };
  novaGroup?: number;
}

export const MEDICAL_DISCLAIMER =
  'Informational guidance only — not medical advice. Always verify ingredient labels directly and consult a healthcare professional for medical or severe allergy decisions.';

const KNOWN_CONCERNING_ADDITIVES: Record<
  string,
  { name: string; severity: Severity; reason: string }
> = {
  'en:e129': {
    name: 'Red 40 (Allura Red AC)',
    severity: 'moderate',
    reason: 'Synthetic petroleum-based food dye linked to hyperactivity in sensitive children.',
  },
  'en:e102': {
    name: 'Yellow 5 (Tartrazine)',
    severity: 'moderate',
    reason: 'Synthetic azo dye that may trigger allergic-type reactions or hyperactivity.',
  },
  'en:e110': {
    name: 'Yellow 6 (Sunset Yellow)',
    severity: 'moderate',
    reason: 'Synthetic azo dye associated with sensitivity reactions in some individuals.',
  },
  'en:e250': {
    name: 'Sodium Nitrite',
    severity: 'high',
    reason: 'Preservative in processed meats that can form nitrosamines when heated or digested.',
  },
  'en:e251': {
    name: 'Sodium Nitrate',
    severity: 'high',
    reason: 'Preservative that converts to nitrites in the body; linked to vascular and cancer risks.',
  },
  'en:e211': {
    name: 'Sodium Benzoate',
    severity: 'moderate',
    reason: 'Preservative that can form benzene (a carcinogen) when combined with vitamin C.',
  },
  'en:e320': {
    name: 'BHA (Butylated Hydroxyanisole)',
    severity: 'high',
    reason: 'Synthetic antioxidant classified as reasonably anticipated to be a human carcinogen.',
  },
  'en:e321': {
    name: 'BHT (Butylated Hydroxytoluene)',
    severity: 'moderate',
    reason: 'Synthetic preservative with potential endocrine-disrupting concerns.',
  },
  'en:e951': {
    name: 'Aspartame',
    severity: 'low',
    reason: 'Artificial sweetener; unsafe for PKU and debated for metabolic sensitivity.',
  },
  'en:e621': {
    name: 'Monosodium Glutamate (MSG)',
    severity: 'low',
    reason: 'Flavor enhancer; high sodium contributor and may cause sensitivity in some people.',
  },
};

export function parseOpenFoodFactsPayload(raw: any): OpenFoodFactsProduct | null {
  if (!raw || raw.status !== 1 || !raw.product) {
    return null;
  }
  const p = raw.product;
  const nutriments = p.nutriments || {};
  return {
    productName: p.product_name || p.generic_name || 'Unknown Packaged Product',
    brands: p.brands || undefined,
    ingredientsText: p.ingredients_text_en || p.ingredients_text || undefined,
    additivesTags: Array.isArray(p.additives_tags) ? p.additives_tags : [],
    allergensTags: Array.isArray(p.allergens_tags) ? p.allergens_tags : [],
    nutriments: {
      sugars100g: typeof nutriments.sugars_100g === 'number' ? nutriments.sugars_100g : undefined,
      sodium100g: typeof nutriments.sodium_100g === 'number' ? nutriments.sodium_100g : undefined,
      saturatedFat100g:
        typeof nutriments['saturated-fat_100g'] === 'number'
          ? nutriments['saturated-fat_100g']
          : undefined,
      energyKcal100g:
        typeof nutriments['energy-kcal_100g'] === 'number'
          ? nutriments['energy-kcal_100g']
          : undefined,
    },
    novaGroup: typeof p.nova_group === 'number' ? p.nova_group : undefined,
  };
}

export function extractKnownAdditives(additivesTags: string[]): HarmfulSubstance[] {
  const found: HarmfulSubstance[] = [];
  for (const tag of additivesTags) {
    const normalized = tag.toLowerCase();
    const match = KNOWN_CONCERNING_ADDITIVES[normalized];
    if (match) {
      found.push(match);
    }
  }
  return found;
}

export function buildGeminiPrompt(params: {
  presetConditions: string[];
  customNotes: string;
  offProduct: OpenFoodFactsProduct | null;
  knownAdditives: HarmfulSubstance[];
  sensorPayload?: Record<string, unknown>;
}): string {
  const conditionsList =
    params.presetConditions.length > 0 ? params.presetConditions.join(', ') : 'None specified';

  const offSection = params.offProduct
    ? `
PACKAGED PRODUCT DATA (from Open Food Facts barcode lookup):
- Product Name: ${params.offProduct.productName}
- Brand: ${params.offProduct.brands ?? 'Unknown'}
- Ingredients: ${params.offProduct.ingredientsText ?? 'Not listed'}
- Allergens: ${params.offProduct.allergensTags.join(', ') || 'None listed'}
- Nutrition per 100g: Sugars=${params.offProduct.nutriments.sugars100g ?? '?'}g, Sodium=${
        params.offProduct.nutriments.sodium100g ?? '?'
      }g, Saturated Fat=${params.offProduct.nutriments.saturatedFat100g ?? '?'}g, Calories=${
        params.offProduct.nutriments.energyKcal100g ?? '?'
      }kcal
- Pre-flagged Additives: ${
        params.knownAdditives.map((a) => `${a.name} (${a.severity})`).join('; ') || 'None'
      }`
    : 'No barcode database match provided; rely on the image (read any visible ingredient/nutrition label via OCR, or visually inspect the food/drink).';

  const sensorSection = params.sensorPayload
    ? `\nEXTERNAL HARDWARE SENSOR READING:\n${JSON.stringify(params.sensorPayload)}`
    : '';

  return `You are a food safety, chemical additive, freshness, and clinical nutrition assistant.
Analyze the provided food or drink (image and/or product data) for the user's health profile.

USER HEALTH PROFILE:
- Pre-existing conditions: ${conditionsList}
- Custom notes / allergies / medications: ${params.customNotes || 'None'}

${offSection}
${sensorSection}

INSTRUCTIONS:
1. Identify the itemName and category ("packaged" | "produce" | "prepared_meal" | "beverage").
2. Check for harmful chemicals, additives, preservatives, artificial dyes, trans fats, excessive sugars/sodium, or allergens. Be honest: if it's an unpackaged item with no label, do NOT invent hidden chemical test results; only flag visible/known risks.
3. Assess visual freshness ("fresh" | "consume_soon" | "spoiled" | "not_applicable"). For sealed packaged items where food isn't visible, use "not_applicable" and note packaging integrity if visible. For produce/meals, list concrete visualCues observed in the photo.
4. Evaluate EVERY condition in the user's profile in "healthImpact" with status ("safe" | "caution" | "avoid") and a concise explanation referencing actual ingredients/nutrients.
5. Set the overall "verdict" to the strictest applicable level ("avoid" if spoiled or any condition/allergen is "avoid" or high-severity toxin; "caution" if consume_soon or moderate risk; otherwise "safe").
6. Return ONLY valid JSON matching this exact shape (no markdown fences):
{
  "itemName": string,
  "category": "packaged" | "produce" | "prepared_meal" | "beverage",
  "verdict": "safe" | "caution" | "avoid",
  "freshness": {
    "status": "fresh" | "consume_soon" | "spoiled" | "not_applicable",
    "confidence": number,
    "visualCues": string[]
  },
  "harmfulSubstances": [
    { "name": string, "severity": "low" | "moderate" | "high", "reason": string }
  ],
  "healthImpact": [
    { "condition": string, "status": "safe" | "caution" | "avoid", "explanation": string }
  ],
  "summary": string
}`;
}

export function normalizeAnalysisResult(
  raw: Partial<AnalysisResult>,
  preFlaggedAdditives: HarmfulSubstance[] = []
): AnalysisResult {
  const validVerdicts: Verdict[] = ['safe', 'caution', 'avoid'];
  const validCategories: ItemCategory[] = ['packaged', 'produce', 'prepared_meal', 'beverage'];
  const validFreshness: FreshnessStatus[] = ['fresh', 'consume_soon', 'spoiled', 'not_applicable'];

  const mergedSubstances = [...preFlaggedAdditives];
  const seenNames = new Set(mergedSubstances.map((s) => s.name.toLowerCase()));

  if (Array.isArray(raw.harmfulSubstances)) {
    for (const item of raw.harmfulSubstances) {
      if (item && item.name && !seenNames.has(item.name.toLowerCase())) {
        seenNames.add(item.name.toLowerCase());
        mergedSubstances.push({
          name: String(item.name),
          severity: ['low', 'moderate', 'high'].includes(item.severity) ? item.severity : 'moderate',
          reason: String(item.reason || 'Potential additive or chemical concern.'),
        });
      }
    }
  }

  const healthImpact: HealthImpactItem[] = Array.isArray(raw.healthImpact)
    ? raw.healthImpact.map((h) => ({
        condition: String(h.condition || 'General'),
        status: validVerdicts.includes(h.status) ? h.status : 'caution',
        explanation: String(h.explanation || ''),
      }))
    : [];

  let verdict: Verdict = validVerdicts.includes(raw.verdict as Verdict)
    ? (raw.verdict as Verdict)
    : 'caution';

  const freshnessStatus: FreshnessStatus = validFreshness.includes(
    raw.freshness?.status as FreshnessStatus
  )
    ? (raw.freshness!.status as FreshnessStatus)
    : 'not_applicable';

  // Safety invariant: spoiled food or any 'avoid' condition forces overall 'avoid'
  if (freshnessStatus === 'spoiled' || healthImpact.some((h) => h.status === 'avoid')) {
    verdict = 'avoid';
  } else if (
    verdict === 'safe' &&
    (freshnessStatus === 'consume_soon' ||
      healthImpact.some((h) => h.status === 'caution') ||
      mergedSubstances.some((s) => s.severity === 'high'))
  ) {
    verdict = 'caution';
  }

  return {
    itemName: String(raw.itemName || 'Scanned Food / Drink'),
    category: validCategories.includes(raw.category as ItemCategory)
      ? (raw.category as ItemCategory)
      : 'packaged',
    verdict,
    freshness: {
      status: freshnessStatus,
      confidence:
        typeof raw.freshness?.confidence === 'number'
          ? Math.max(0, Math.min(1, raw.freshness.confidence))
          : 0.7,
      visualCues: Array.isArray(raw.freshness?.visualCues)
        ? raw.freshness!.visualCues.map(String)
        : [],
    },
    harmfulSubstances: mergedSubstances,
    healthImpact,
    summary: String(raw.summary || 'Analysis complete. Review the details below.'),
    medicalDisclaimer: MEDICAL_DISCLAIMER,
  };
}
