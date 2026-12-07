import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { fetchScanHistory } from '../../services/analysisService';
import type { ScanHistoryRecord, Verdict } from '../../../shared/types';

const VERDICT_BADGE: Record<Verdict, { bg: string; text: string; label: string }> = {
  safe: { bg: '#DCFCE7', text: '#166534', label: 'SAFE' },
  caution: { bg: '#FEF3C7', text: '#92400E', label: 'CAUTION' },
  avoid: { bg: '#FEE2E2', text: '#991B1B', label: 'AVOID' },
};

export default function HistoryScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<ScanHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const data = await fetchScanHistory(user.id);
      setItems(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadHistory();
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No Scans Yet</Text>
            <Text style={styles.emptySubtitle}>
              Point your camera at any food, drink, or barcode in the Scan tab to see your results
              here.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const badge = VERDICT_BADGE[item.verdict];
          return (
            <Pressable
              style={styles.card}
              onPress={() => router.push(`/result/${item.id}`)}
            >
              <View style={styles.cardLeft}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.itemName}
                </Text>
                <Text style={styles.metaText}>
                  {new Date(item.createdAt).toLocaleDateString()} •{' '}
                  {item.source === 'barcode' ? 'Barcode' : 'Photo'}
                </Text>
              </View>
              <View style={styles.cardRight}>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeText, { color: badge.text }]}>{badge.label}</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
  listContent: { padding: 16, gap: 10 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyBox: { alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardLeft: { flex: 1, marginRight: 12 },
  itemName: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  metaText: { fontSize: 12, color: '#64748B', marginTop: 4 },
  cardRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
