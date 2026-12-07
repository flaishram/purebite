import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  buildGeminiPrompt,
  extractKnownAdditives,
  normalizeAnalysisResult,
  parseOpenFoodFactsPayload,
  type OpenFoodFactsProduct,
} from './lib.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') ?? '';

    if (!geminiApiKey) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY is not configured on server' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { source = 'camera_photo', barcode, imageBase64, mimeType = 'image/jpeg', sensorPayload } =
      body;

    if (!barcode && !imageBase64 && !sensorPayload) {
      return new Response(
        JSON.stringify({ error: 'Provide at least a photo, barcode, or sensor payload.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Fetch user's health profile
    const { data: profile } = await supabase
      .from('health_profiles')
      .select('preset_conditions, custom_notes')
      .eq('user_id', user.id)
      .maybeSingle();

    const presetConditions: string[] = profile?.preset_conditions ?? [];
    const customNotes: string = profile?.custom_notes ?? '';

    // 2. If barcode provided, query Open Food Facts
    let offProduct: OpenFoodFactsProduct | null = null;
    if (barcode) {
      try {
        const offRes = await fetch(
          `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`
        );
        if (offRes.ok) {
          const offJson = await offRes.json();
          offProduct = parseOpenFoodFactsPayload(offJson);
        }
      } catch {
        // Non-fatal: continue with image/AI if OFF is unreachable
      }
    }

    const knownAdditives = offProduct ? extractKnownAdditives(offProduct.additivesTags) : [];

    // 3. Call Gemini Multimodal API
    const prompt = buildGeminiPrompt({
      presetConditions,
      customNotes,
      offProduct,
      knownAdditives,
      sensorPayload,
    });

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (imageBase64) {
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: imageBase64,
        },
      });
    }

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return new Response(
        JSON.stringify({ error: 'AI analysis failed', details: errText }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(rawText);
    const analysis = normalizeAnalysisResult(parsed, knownAdditives);

    // 4. Save to scan_history
    const { data: savedRow, error: insertError } = await supabase
      .from('scan_history')
      .insert({
        user_id: user.id,
        source,
        item_name: analysis.itemName,
        barcode: barcode ?? null,
        verdict: analysis.verdict,
        analysis_json: analysis,
      })
      .select('id, created_at')
      .single();

    if (insertError) {
      return new Response(JSON.stringify({ error: insertError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        id: savedRow.id,
        createdAt: savedRow.created_at,
        source,
        barcode: barcode ?? null,
        analysis,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
