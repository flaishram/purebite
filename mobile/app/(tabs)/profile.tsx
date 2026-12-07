import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, LogOut } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { fetchHealthProfile, saveHealthProfile } from '../../services/analysisService';
import { HEALTH_CONDITION_PRESETS, type HealthConditionPreset } from '../../../shared/types';

export default function HealthProfileScreen() {
  const { user, signOut } = useAuth();
  const [selected, setSelected] = useState<HealthConditionPreset[]>([]);
  const [customNotes, setCustomNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchHealthProfile(user.id)
      .then((profile) => {
        setSelected(profile.presetConditions);
        setCustomNotes(profile.customNotes);
      })
      .catch((err) => {
        Alert.alert('Load Error', err instanceof Error ? err.message : 'Could not load profile.');
      })
      .finally(() => setLoading(false));
  }, [user]);

  const toggleCondition = (id: HealthConditionPreset) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await saveHealthProfile({
        userId: user.id,
        presetConditions: selected,
        customNotes: customNotes.trim(),
      });
      Alert.alert('Saved', 'Your health profile has been updated.');
    } catch (err) {
      Alert.alert('Save Error', err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Pre-Existing Health Conditions</Text>
      <Text style={styles.sectionSubtitle}>
        Select any conditions below. PureBite will check every scanned food or drink against these
        automatically.
      </Text>

      <View style={styles.chipGrid}>
        {HEALTH_CONDITION_PRESETS.map((option) => {
          const isSelected = selected.includes(option.id);
          return (
            <Pressable
              key={option.id}
              style={[styles.chip, isSelected && styles.chipSelected]}
              onPress={() => toggleCondition(option.id)}
            >
              <View style={styles.chipHeader}>
                <Text style={[styles.chipLabel, isSelected && styles.chipLabelSelected]}>
                  {option.label}
                </Text>
                {isSelected && <Check size={16} color="#FFFFFF" />}
              </View>
              <Text style={[styles.chipDesc, isSelected && styles.chipDescSelected]}>
                {option.description}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
        Custom Conditions, Allergies & Medications
      </Text>
      <Text style={styles.sectionSubtitle}>
        Example: &quot;Allergic to sesame and kiwi; taking warfarin; avoiding artificial dyes&quot;
      </Text>

      <TextInput
        style={styles.textArea}
        multiline
        numberOfLines={4}
        placeholder="Type any additional conditions, allergies, or dietary restrictions..."
        placeholderTextColor="#94A3B8"
        value={customNotes}
        onChangeText={setCustomNotes}
        textAlignVertical="top"
      />

      <Pressable
        style={[styles.saveButton, saving && styles.buttonDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.saveButtonText}>Save Health Profile</Text>
        )}
      </Pressable>

      <View style={styles.accountFooter}>
        <Text style={styles.accountEmail}>Signed in as {user?.email}</Text>
        <Pressable style={styles.signOutButton} onPress={signOut}>
          <LogOut size={16} color="#DC2626" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  sectionSubtitle: { fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 14, lineHeight: 19 },
  chipGrid: { gap: 10 },
  chip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
  },
  chipSelected: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  chipHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipLabel: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  chipLabelSelected: { color: '#FFFFFF' },
  chipDesc: { fontSize: 12, color: '#64748B', marginTop: 4 },
  chipDescSelected: { color: '#ECFDF5' },
  textArea: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    fontSize: 14,
    color: '#0F172A',
    minHeight: 100,
  },
  saveButton: {
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  buttonDisabled: { opacity: 0.6 },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  accountFooter: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  accountEmail: { fontSize: 13, color: '#64748B', flex: 1 },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
  },
  signOutText: { color: '#DC2626', fontSize: 13, fontWeight: '600' },
});
