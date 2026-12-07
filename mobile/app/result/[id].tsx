import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, ArrowLeft, CheckCircle2, FlaskConical, Leaf, ShieldAlert } from 'lucide-react-native';
import { fetchScanById } from '../../services/analysisService';
import type { ScanHistoryRecord, Verdict } from '../../../shared/types';

const VERDICT_THEME: Record<
  Verdict,
  { bg: string; border: string; text: string; label: string }
> = {
  safe: { bg: '#ECFDF5', border: '#10B981', text: '#065F46', label: 'SAFE TO CONSUME' },
  caution: { bg: '#FFFBEB', border: '#F59E0B', text: '#92400E', label: 'CONSUME WITH CAUTION' },
  avoid: { bg: '#FEF2F2', border: '#EF4444', text: '#991B1B', label: 'AVOID / NOT RECOMMENDED' },
};

export default function ResultDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [record, setRecord] = useState<ScanHistoryRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetchScanById(id)
      .then(setRecord)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  if (!record) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFoundText}>Scan result not found.</Text>
        <Pressable style={styles.backPill} onPress={() => router.back()}>
          <Text style={styles.backPillText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const { analysis } = record;
  const theme = VERDICT_THEME[analysis.verdict];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable style={styles.topBack} onPress={() => router.back()}>
        <ArrowLeft size={20} color="#0F172A" />
        <Text style={styles.topBackText}>Back to Scanner</Text>
      </Pressable>

      {/* Verdict Banner */}
      <View style={[styles.verdictBanner, { backgroundColor: theme.bg, borderColor: theme.border }]}>
        <View style={styles.verdictHeader}>
          {analysis.verdict === 'safe' ? (
            <CheckCircle2 size={28} color={theme.text} />
          ) : analysis.verdict === 'caution' ? (
            <AlertTriangle size={28} color={theme.text} />
          ) : (
            <ShieldAlert size={28} color={theme.text} />
          )}
          <Text style={[styles.verdictLabel, { color: theme.text }]}>{theme.label}</Text>
        </View>
        <Text style={styles.itemTitle}>{analysis.itemName}</Text>
        <Text style={styles.summaryText}>{analysis.summary}</Text>
      </View>

      {/* Health Condition Impact */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionHeading}>Your Health Conditions</Text>
        {analysis.healthImpact.length === 0 ? (
          <Text style={styles.mutedText}>
            No pre-existing conditions selected. Add conditions in the Health Profile tab for
            personalized alerts.
          </Text>
        ) : (
          analysis.healthImpact.map((item, idx) => {
            const condTheme = VERDICT_THEME[item.status];
            return (
              <View key={idx} style={styles.impactRow}>
                <View style={styles.impactHeader}>
                  <Text style={styles.impactCondition}>{item.condition}</Text>
                  <View style={[styles.smallBadge, { backgroundColor: condTheme.bg }]}>
                    <Text style={[styles.smallBadgeText, { color: condTheme.text }]}>
                      {item.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.impactExplanation}>{item.explanation}</Text>
              </View>
            );
          })
        )}
      </View>

      {/* Harmful Chemicals & Additives */}
      <View style={styles.sectionCard}>
        <View style={styles.headingWithIcon}>
          <FlaskConical size={18} color="#0F172A" />
          <Text style={styles.sectionHeading}>Harmful Chemicals & Additives</Text>
        </View>
        {analysis.harmfulSubstances.length === 0 ? (
          <Text style={styles.mutedText}>No concerning chemical additives detected.</Text>
        ) : (
          analysis.harmfulSubstances.map((sub, idx) => (
            <View key={idx} style={styles.substanceRow}>
              <View style={styles.impactHeader}>
                <Text style={styles.substanceName}>{sub.name}</Text>
                <Text style={styles.severityText}>{sub.severity.toUpperCase()} RISK</Text>
              </View>
              <Text style={styles.impactExplanation}>{sub.reason}</Text>
            </View>
          ))
        )}
      </View>

      {/* Freshness Assessment */}
      <View style={styles.sectionCard}>
        <View style={styles.headingWithIcon}>
          <Leaf size={18} color="#0F172A" />
          <Text style={styles.sectionHeading}>Freshness Assessment</Text>
        </View>
        <Text style={styles.freshnessStatus}>
          Status: {analysis.freshness.status.replace('_', ' ').toUpperCase()} (
          {Math.round(analysis.freshness.confidence * 100)}% confidence)
        </Text>
        {analysis.freshness.visualCues.length > 0 && (
          <View style={styles.cuesList}>
            {analysis.freshness.visualCues.map((cue, idx) => (
              <Text key={idx} style={styles.cueItem}>
                • {cue}
              </Text>
            ))}
          </View>
        )}
      </View>

      {/* Medical Disclaimer */}
      <View style={styles.disclaimerBox}>
        <Text style={styles.disclaimerText}>{analysis.medicalDisclaimer}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingTop: 56, paddingBottom: 40, gap: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
  notFoundText: { fontSize: 16, color: '#64748B', marginBottom: 12 },
  backPill: { backgroundColor: '#059669', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  backPillText: { color: '#FFFFFF', fontWeight: '600' },
  topBack: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  topBackText: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  verdictBanner: {
    borderWidth: 2,
    borderRadius: 18,
    padding: 18,
  },
  verdictHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  verdictLabel: { fontSize: 16, fontWeight: '800', letterSpacing: 0.4 },
  itemTitle: { fontSize: 22, fontWeight: '700', color: '#0F172A', marginTop: 10 },
  summaryText: { fontSize: 14, color: '#334155', marginTop: 6, lineHeight: 20 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  headingWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionHeading: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  mutedText: { fontSize: 13, color: '#64748B', lineHeight: 19 },
  impactRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  impactHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  impactCondition: { fontSize: 14, fontWeight: '600', color: '#0F172A', flex: 1 },
  smallBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  smallBadgeText: { fontSize: 11, fontWeight: '700' },
  impactExplanation: { fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 19 },
  substanceRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  substanceName: { fontSize: 14, fontWeight: '600', color: '#991B1B', flex: 1 },
  severityText: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  freshnessStatus: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  cuesList: { gap: 4 },
  cueItem: { fontSize: 13, color: '#475569', lineHeight: 19 },
  disclaimerBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 14,
  },
  disclaimerText: { fontSize: 12, color: '#64748B', lineHeight: 17, textAlign: 'center' },
});
