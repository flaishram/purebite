# PureBite — Food & Drink Safety, Freshness & Health Profile App

PureBite lets you point your phone camera at any food, drink, ingredient label, or barcode to check for:
- **Harmful chemicals & additives** (artificial dyes, nitrites, preservatives, trans fats, allergens)
- **Visual freshness** (spoilage, mold, wilting, bruising)
- **Personalized health verdicts** (`SAFE`, `CAUTION`, or `AVOID`) tailored to your pre-existing conditions (e.g., Diabetes, Hypertension, Celiac, Allergies)

---

## Quick Start (No Coding Required)

### 1. Set Up Supabase (Free Account)
1. Create a free project at [supabase.com](https://supabase.com).
2. In your Supabase dashboard, open **SQL Editor**, paste the contents of `supabase/migrations/001_initial_schema.sql`, and click **Run**.
3. Go to **Project Settings → API** and copy your **Project URL** and **anon public key**.
4. In `mobile/`, copy `.env.example` to `.env` and paste those two values:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

### 2. Deploy the AI Analysis Function
1. Get a free Google Gemini API key from [Google AI Studio](https://aistudio.google.com/).
2. Install the Supabase CLI and deploy the Edge Function:
   ```bash
   npx supabase login
   npx supabase link --project-ref your-project-id
   npx supabase secrets set GEMINI_API_KEY=your_gemini_api_key
   npx supabase functions deploy analyze-item
   ```

### 3. Run the App on Your Phone
1. Install the **Expo Go** app on your iPhone (App Store) or Android phone (Google Play).
2. Start the app from the `mobile/` folder:
   ```bash
   cd mobile
   npx expo start
   ```
3. Scan the QR code shown in your terminal with your phone's camera (iOS) or Expo Go app (Android).

---

## Future Hardware-Assisted Sensing
`mobile/services/sensorAdapter.ts` defines a `SensorReadingAdapter` interface so a future Bluetooth (BLE) spectrometer or chemical sensor can plug directly into the same `analyze-item` backend pipeline.
