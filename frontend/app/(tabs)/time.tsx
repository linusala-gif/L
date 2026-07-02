import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { C, F } from '../../src/theme';
import { Input, GoldButton, ProjectPicker, EmptyState, Segmented } from '../../src/ui';

const today = () => new Date().toISOString().slice(0, 10);

export default function TimeScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const isAdmin = user?.role === 'admin';

  const [projects, setProjects] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [view, setView] = useState<'mina' | 'alla'>('mina');
  const [showForm, setShowForm] = useState(false);

  const [projectId, setProjectId] = useState<string | null>(null);
  const [date, setDate] = useState(today());
  const [hours, setHours] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [projs, ents] = await Promise.all([
        api('/projects'),
        api(`/time-entries${view === 'mina' ? '?mine=true' : ''}`),
      ]);
      setProjects(projs);
      setEntries(ents);
    } catch {}
  }, [view]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const save = async () => {
    if (!projectId) { setError('Välj ett projekt'); return; }
    const h = parseFloat(hours.replace(',', '.'));
    if (!h || h <= 0 || h > 24) { setError('Ange giltigt antal timmar (0–24)'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setError('Datum måste vara ÅÅÅÅ-MM-DD'); return; }
    setError(null);
    setSaving(true);
    try {
      await api('/time-entries', { method: 'POST', body: { project_id: projectId, date, hours: h, note } });
      setHours(''); setNote(''); setShowForm(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: string) => {
    const doDelete = async () => { try { await api(`/time-entries/${id}`, { method: 'DELETE' }); await load(); } catch {} };
    if (Platform.OS === 'web') { doDelete(); return; }
    Alert.alert('Ta bort', 'Ta bort denna tidspost?', [
      { text: 'Avbryt', style: 'cancel' },
      { text: 'Ta bort', style: 'destructive', onPress: doDelete },
    ]);
  };

  const totalHours = entries.reduce((sum, e) => sum + e.hours, 0);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.container}>
      <FlatList
        data={entries}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 110, paddingHorizontal: 20 }}
        ListHeaderComponent={
          <View>
            <View style={s.headerRow}>
              <Text style={s.title}>Tidrapportering</Text>
              <TouchableOpacity style={s.addBtn} onPress={() => setShowForm(!showForm)} testID="toggle-time-form">
                <Ionicons name={showForm ? 'close' : 'add'} size={24} color={C.onBrand} />
              </TouchableOpacity>
            </View>

            {showForm && (
              <View style={s.formCard}>
                <ProjectPicker projects={projects} value={projectId} onChange={setProjectId} />
                <Input label="Datum" value={date} onChangeText={setDate} placeholder="ÅÅÅÅ-MM-DD" />
                <Input label="Antal timmar" value={hours} onChangeText={setHours} placeholder="t.ex. 8" keyboardType="decimal-pad" />
                <Input label="Anteckning (valfritt)" value={note} onChangeText={setNote} placeholder="Vad gjordes?" />
                {error && <Text style={s.error}>{error}</Text>}
                <GoldButton title="Spara tid" onPress={save} loading={saving} />
              </View>
            )}

            {isAdmin && (
              <View style={{ marginBottom: 16 }}>
                <Segmented
                  options={[{ key: 'mina', label: 'Mina timmar' }, { key: 'alla', label: 'Alla anställda' }]}
                  value={view}
                  onChange={(k) => setView(k as any)}
                />
              </View>
            )}

            <View style={s.totalCard}>
              <Text style={s.totalLabel}>Totalt</Text>
              <Text style={s.totalValue}>{totalHours} h</Text>
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="time-outline" title="Ingen tid rapporterad" subtitle="Tryck på + för att logga dina timmar" />}
        renderItem={({ item }) => (
          <View style={s.entry}>
            <View style={{ flex: 1 }}>
              <Text style={s.entryProject}>{item.project_name}</Text>
              <Text style={s.entryMeta}>
                {item.date}{view === 'alla' ? ` · ${item.user_name}` : ''}{item.note ? ` · ${item.note}` : ''}
              </Text>
            </View>
            <Text style={s.entryHours}>{item.hours} h</Text>
            {(isAdmin || item.user_id === user?.id) && (
              <TouchableOpacity onPress={() => remove(item.id)} style={{ padding: 8 }}>
                <Ionicons name="trash-outline" size={17} color={C.onSurfaceTertiary} />
              </TouchableOpacity>
            )}
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { color: C.onSurface, fontFamily: F.displayBold, fontSize: 28 },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' },
  formCard: { backgroundColor: C.surfaceSecondary, borderRadius: 20, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: C.border },
  error: { color: C.onError, fontFamily: F.medium, fontSize: 13, marginBottom: 12 },
  totalCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: C.brandTertiary, borderRadius: 16, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: C.brandSecondary,
  },
  totalLabel: { color: C.onBrandTertiary, fontFamily: F.medium, fontSize: 14 },
  totalValue: { color: C.brand, fontFamily: F.bold, fontSize: 22 },
  entry: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceSecondary,
    borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border,
  },
  entryProject: { color: C.onSurface, fontFamily: F.semibold, fontSize: 15 },
  entryMeta: { color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 12, marginTop: 2 },
  entryHours: { color: C.brand, fontFamily: F.bold, fontSize: 17, marginHorizontal: 8 },
});
