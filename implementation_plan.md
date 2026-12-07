# Food & Drink Safety, Freshness & Health-Condition App — Implementation Plan

## Goal Description
Build a cross-platform mobile application (iOS & Android) where a user can point their camera at any **food or drink** (packaged or unpackaged), capture a photo or scan a barcode, and immediately receive:
1. **Harmful Chemical & Additive Alerts** — Identifies concerning preservatives, artificial dyes, hidden sugars, banned/restricted additives, or allergens from ingredient labels and barcodes.
2. **Freshness Assessment** — Evaluates visual freshness cues (e.g., browning, bruising, mold, wilting, discoloration, packaging integrity) for raw produce, cooked meals, and beverages.
3. **Personalized Health Verdict** — Cross-references the item's ingredients, nutrition profile, and freshness against the user's pre-existing health conditions (e.g., Diabetes, Hypertension, Kidney Disease, Celiac, Food Allergies, or custom conditions) to output a clear **Safe / Caution / Avoid** verdict with plain-English explanations.

Because you plan to pursue **hardware-assisted chemical sensing** later, the architecture separates the **Input Source** (`camera_photo`, `barcode`, and a future `ble_sensor` interface) from the **Analysis Engine**, so external spectrometers or chemical sensors can be plugged in later without rewriting the app.

---

## User Review Required

> [!IMPORTANT]
> **What a Phone Camera Can vs. Cannot Detect (v1 Reality)**
> - **Packaged Foods & Drinks:** A camera can read barcodes and ingredient/nutrition labels (OCR) to flag harmful additives, chemicals, preservatives, and allergens with high accuracy.
> - **Unpackaged Produce & Meals:** A camera can identify the dish/ingredient and assess **visual** freshness (mold, wilting, browning, spoilage cues), and estimate nutrition/glycemic impact.
> - **Invisible Toxins/Pesticides:** A standard smartphone camera cannot chemically assay invisible pesticide residues, heavy metals, or bacteria inside food—those require the future **hardware-assisted sensor** integration. The app will clearly communicate confidence levels and limitations.

> [!CAUTION]
> **Medical Disclaimer & Safety Guardrails**
> This app provides informational guidance, **not medical advice**. Every verdict screen will display a clear disclaimer advising users with severe allergies or medical conditions to verify labels directly and consult a healthcare professional.

> [!NOTE]
> **External Accounts Needed When We Build**
> Because you chose cloud accounts + secure AI backend, we will use:
> - **Supabase** (free tier available) for Email/Google Login, Database, and secure Edge Functions.
> - **Google Gemini API** (for multimodal image/label analysis) and **Open Food Facts API** (free, open-source barcode database).
> - **Expo** (free) to run and preview the app directly on your phone via the **Expo Go** app with zero native build setup.

---

## How It Works & Technology Stack

### System Architecture

```mermaid
flowchart TD
    User["Mobile App (React Native + Expo)"] -->|1. Take Photo / Scan Barcode| Capture["Capture Module\n(expo-camera)"]
    Capture -->|2. Upload Image / Barcode + Auth Token| Edge["Supabase Edge Function\n(/analyze-item)"]
    
    subgraph Backend ["Supabase Cloud Backend"]
        Edge -->|3a. If Barcode| OFF["Open Food Facts API\n(Ingredients & Nutrition)"]
        Edge -->|3b. Photo / Label OCR / Freshness| Gemini["Gemini Multimodal AI\n(Vision + Structured JSON)"]
        Edge -->|4. Fetch User Health Profile| DB[("Supabase Postgres\n(Profiles, Conditions, History)")]
        Edge -->|5. Evaluate Rules + AI Reasoning| Engine["Health & Chemical\nEvaluation Engine"]
        Engine -->|6. Save Scan Result| DB
    end
    
    Engine -->|7. Return Verdict JSON| User
    
    Future["Future: External Hardware Sensor\n(BLE Spectrometer)"] -.->|Plugs into same Analysis Interface| Capture
```

### Technology Choices (Designed for Simplicity & Maintainability)

| Layer | Technology | Why This Choice |
| :--- | :--- | :--- |
| **Mobile App** | **React Native (Expo) + TypeScript** | Single codebase for iOS & Android; instant testing on your real phone via Expo Go; built-in camera, barcode scanning, and future Bluetooth (BLE) support. |
| **Navigation & UI** | **Expo Router + NativeWind (Tailwind)** | Clean file-based screens with modern, accessible traffic-light cards (Green / Amber / Red). |
| **Auth & Database** | **Supabase (Auth + Postgres)** | Handles Email & Google sign-in, encrypted health profile storage, and scan history in one dashboard—no separate server to manage. |
| **AI & Vision** | **Gemini Multimodal API** (via Supabase Edge Function) | Single model handles label OCR, dish/produce recognition, visual freshness inspection, and structured JSON output—faster and simpler than stitching 3–4 separate ML models. |
| **Packaged Food DB** | **Open Food Facts API** | Free, global database of millions of barcodes with ingredients, NOVA processing groups, additives, and nutrition facts. |
| **Backend Proxy** | **Supabase Edge Functions (Deno/TypeScript)** | Keeps your Gemini API key off the mobile app, fetches your health profile securely, and enforces strict JSON output + safety rules. |

---

## Proposed Changes

We will organize the workspace cleanly into two folders: `mobile/` (the Expo app) and `supabase/` (database schema & Edge Functions).

### 1. Project & Shared Contracts

#### [NEW] `shared/types.ts`
Defines the core data structures shared between the mobile app and the backend:
- `ScanSource`: `'camera_photo' | 'barcode' | 'ble_sensor'` (ready for future hardware)
- `HealthConditionPreset`: `'diabetes_type_1' | 'diabetes_type_2' | 'hypertension' | 'high_cholesterol' | 'kidney_disease' | 'celiac_gluten' | 'lactose_intolerance' | 'pregnancy' | 'gerd_acid_reflux' | 'nut_allergy' | 'shellfish_allergy'`
- `UserHealthProfile`: Selected preset conditions, custom conditions/allergens/medications text.
- `AnalysisResult`:
  - `itemName`, `category` (`packaged` | `produce` | `prepared_meal` | `beverage`)
  - `verdict`: `'safe' | 'caution' | 'avoid'`
  - `freshness`: `{ status: 'fresh' | 'consume_soon' | 'spoiled' | 'not_applicable', confidence: number, visualCues: string[] }`
  - `harmfulSubstances`: `Array<{ name: string, severity: 'low' | 'moderate' | 'high', reason: string }>`
  - `healthImpact`: `Array<{ condition: string, status: 'safe' | 'caution' | 'avoid', explanation: string }>`
  - `summary`: Plain-English takeaway + medical disclaimer flag.

---

### 2. Supabase Backend (`supabase/`)

#### [NEW] `supabase/migrations/001_initial_schema.sql`
Creates Postgres tables with **Row Level Security (RLS)** so users can only ever read/write their own health data:
- `health_profiles`: `user_id`, `preset_conditions` (text[]), `custom_notes` (text), `updated_at`.
- `scan_history`: `id`, `user_id`, `source`, `item_name`, `barcode`, `image_url`, `verdict`, `analysis_json` (jsonb), `created_at`.

#### [NEW] `supabase/functions/analyze-item/index.ts`
The core serverless endpoint:
1. Verifies the user's Supabase JWT token.
2. Loads the user's `health_profiles` row from Postgres.
3. If a `barcode` is provided, queries **Open Food Facts** (`https://world.openfoodfacts.org/api/v2/product/{barcode}.json`) for exact ingredients, additives (`additives_tags`), and nutrition (`nutriments`).
4. Sends the photo (if provided) + Open Food Facts data + user health profile to **Gemini Multimodal AI** with a strict JSON schema prompt that:
   - Identifies the food/drink and checks for harmful additives/chemicals (e.g., artificial dyes like Red 40/Yellow 5, nitrites, trans fats, high-fructose corn syrup, potassium bromate, BHA/BHT, artificial sweeteners if relevant).
   - Evaluates visual freshness cues for unpackaged items.
   - Evaluates each of the user's listed health conditions (e.g., for Diabetes: sugar, glycemic load, refined carbs; for Hypertension: sodium; for Celiac: gluten-containing grains).
5. Saves the result to `scan_history` and returns the structured `AnalysisResult`.

---

### 3. Mobile Application (`mobile/`)

#### [NEW] `mobile/app/(auth)/login.tsx`
Email/Password and Google Sign-In screen powered by Supabase Auth.

#### [NEW] `mobile/app/(tabs)/index.tsx` — **Scanner Home Screen**
- Full-screen live camera viewfinder (`expo-camera`) with:
  - **One-tap Capture** button (for any food, drink, or ingredient label).
  - **Auto Barcode Detection** toggle/overlay (instant lookup when pointing at a barcode).
  - **Gallery Upload** button (analyze an existing photo).
  - Clear loading state ("Checking ingredients, freshness & your health profile...").

#### [NEW] `mobile/app/result/[id].tsx` — **Verdict & Breakdown Screen**
- **Top Banner**: Large color-coded verdict (**SAFE** in green, **CAUTION** in amber, **AVOID** in red) with item name and summary.
- **Health Condition Breakdown**: Card per condition (e.g., *"Diabetes: Avoid — 32g added sugar per serving causes rapid blood glucose spike"*).
- **Harmful Chemicals & Additives**: List of flagged substances with severity badges and why they are flagged.
- **Freshness Card**: Freshness status, visual cues observed (e.g., *"Bright color, firm skin, no visible mold"*), or *"N/A (Sealed Packaged Item)"*.
- **Medical Disclaimer Footer**: Persistent, unobtrusive notice.

#### [NEW] `mobile/app/(tabs)/profile.tsx` — **Health Profile Screen**
- Interactive chip selector for common conditions (Diabetes Type 1/2, Hypertension, High Cholesterol, Kidney Disease, Celiac, Allergies, Pregnancy, GERD).
- Free-text input for custom conditions, allergies, or medications (e.g., *"Allergic to sesame, taking warfarin"*).
- Saves directly to Supabase `health_profiles`.

#### [NEW] `mobile/app/(tabs)/history.tsx` — **Scan History Screen**
- Chronological list of past scans with thumbnail, item name, verdict badge, and timestamp; tapping opens the full `result/[id]` screen.

#### [NEW] `mobile/services/sensorAdapter.ts`
A clean placeholder interface (`SensorReadingAdapter`) for future **BLE hardware spectrometer/sensor** integration, so hardware readings can later feed directly into the same `analyze-item` pipeline.

---

## Verification Plan

### Automated Tests
- **TypeScript & Lint Check**: Run `npx tsc --noEmit` in `mobile/` and Deno type-checking for `supabase/functions/analyze-item/index.ts`.
- **Unit Tests**: Test the verdict/rule-mapping and Open Food Facts parser logic with sample payloads (e.g., sugary soda scanned by a diabetic user -> `avoid`; fresh apple scanned by a hypertensive user -> `safe`).

### Manual Verification (Step-by-Step Guide for You)
1. **Run on Your Phone**: Start Expo (`npx expo start`) and scan the QR code with the **Expo Go** app on iOS or Android.
2. **Auth & Profile**: Sign in, select **Diabetes (Type 2)** in the Health Profile tab, and save.
3. **Test Scenarios**:
   - Scan a sugary packaged drink (barcode or label photo) -> verify it flags added sugars/additives and returns **Avoid** for Diabetes.
   - Take a photo of fresh fruit vs. bruised/wilted produce -> verify the **Freshness** card reflects the visual state.
   - Check the **History** tab -> verify the scan persists across app restarts and sign-in sessions.
