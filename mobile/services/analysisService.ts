import { supabase } from '../lib/supabase';
import type {
  AnalysisResult,
  AnalyzeItemRequest,
  HealthConditionPreset,
  ScanHistoryRecord,
  UserHealthProfile,
} from '../../shared/types';

export interface AnalyzeItemResponse {
  id: string;
  createdAt: string;
  source: AnalyzeItemRequest['source'];
  barcode: string | null;
  analysis: AnalysisResult;
}

export async function analyzeFoodOrDrink(
  request: AnalyzeItemRequest
): Promise<AnalyzeItemResponse> {
  const { data, error } = await supabase.functions.invoke<AnalyzeItemResponse>('analyze-item', {
    body: request,
  });

  if (error) {
    throw new Error(error.message || 'Failed to analyze item');
  }
  if (!data) {
    throw new Error('No analysis returned from server');
  }
  return data;
}

export async function fetchHealthProfile(userId: string): Promise<UserHealthProfile> {
  const { data, error } = await supabase
    .from('health_profiles')
    .select('user_id, preset_conditions, custom_notes, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return {
    userId,
    presetConditions: (data?.preset_conditions as HealthConditionPreset[]) ?? [],
    customNotes: data?.custom_notes ?? '',
    updatedAt: data?.updated_at,
  };
}

export async function saveHealthProfile(profile: UserHealthProfile): Promise<void> {
  const { error } = await supabase.from('health_profiles').upsert(
    {
      user_id: profile.userId,
      preset_conditions: profile.presetConditions,
      custom_notes: profile.customNotes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchScanHistory(userId: string): Promise<ScanHistoryRecord[]> {
  const { data, error } = await supabase
    .from('scan_history')
    .select('id, user_id, source, item_name, barcode, verdict, analysis_json, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    source: row.source,
    itemName: row.item_name,
    barcode: row.barcode,
    verdict: row.verdict,
    analysis: row.analysis_json as AnalysisResult,
    createdAt: row.created_at,
  }));
}

export async function fetchScanById(id: string): Promise<ScanHistoryRecord | null> {
  const { data, error } = await supabase
    .from('scan_history')
    .select('id, user_id, source, item_name, barcode, verdict, analysis_json, created_at')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;

  return {
    id: data.id,
    userId: data.user_id,
    source: data.source,
    itemName: data.item_name,
    barcode: data.barcode,
    verdict: data.verdict,
    analysis: data.analysis_json as AnalysisResult,
    createdAt: data.created_at,
  };
}
