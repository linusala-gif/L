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
import { Input, GoldButton, ProjectPicker, EmptyState } from '../../src/ui';

const today = () => new Date().toISOString().slice(0, 10);

export default function Trips() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const isAdmin = user?.role === 'admin';

  const [projects, setProjects] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [date, setDate] = useState(today());
  const [fromLoc, setFromLoc] = useState('');
  const [toLoc, setToLoc] = useState('');
  const [km, setKm] = useState('');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [purpose, setPurpose] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [projs, t] = await Promise.all([api('/projects'), api('/trips')]);
      setProjects(projs);
      setTrips(t);
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const save = async () => {
    if (!fromLoc || !toLoc) { setError('Fyll i från och till'); return; }
    const k = parseFloat(km.replace(',', '.'));
    if (!k || k <= 0) { setError('Ange giltigt antal kilometer'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setError('Datum måste vara ÅÅÅÅ-MM-DD'); return; }
    setError(null);
    setSaving(true);
    try {
      await api('/trips', {
        method: 'POST',
        body: { date, from_location: fromLoc, to_location: toLoc, km: k, project_id: projectId, purpose },
      });
      setFromLoc(''); setToLoc(''); setKm(''); setPurpose(''); setShowForm(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: string) => {
    const doDelete = async () => { try { await api(`/trips/${id}`, { method: 'DELETE' }); await load(); } catch {} };
    if (Platform.OS === 'web') { doDelete(); return; }
    Alert.alert('Ta bort', 'Ta bort denna resa?', [
      { text: 'Avbryt', style: 'cancel' },
      { text: 'Ta bort', style: 'destructive', onPress: doDelete },
    ]);
  };

  const totalKm = trips.reduce((sum, t) => sum + t.km, 0);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.container}>
      <FlatList
        data={trips}
        keyExtractor={(t) => t.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 110, paddingHorizontal: 20 }}
        ListHeaderComponent={
          <View>
            <View style={s.headerRow}>
              <Text style={s.title}>Körjournal</Text>
              <TouchableOpacity style={s.addBtn} onPress={() => setShowForm(!showForm)} testID="toggle-trip-form">
                <Ionicons name={showForm ? 'close' : 'add'} size={24} color={C.onBrand} />
              </TouchableOpacity>
            </View>

            {showForm && (
              <View style={s.formCard}>
                <Input label="Datum" value={date} onChangeText={setDate} placeholder="ÅÅÅÅ-MM-DD" />
                <Input label="Från" value={fromLoc} onChangeText={setFromLoc} placeholder="Startplats" />
                <Input label="Till" value={toLoc} onChangeText={setToLoc} placeholder="Destination" />
                <Input label="Kilometer" value={km} onChangeText={setKm} placeholder="t.ex. 42" keyboardType="decimal-pad" />
                <ProjectPicker projects={projects} value={projectId} onChange={setProjectId} label="Projekt (valfritt)" allowNone />
                <Input label="Syfte (valfritt)" value={purpose} onChangeText={setPurpose} placeholder="t.ex. Materialhämtning" />
                {error && <Text style={s.error}>{error}</Text>}
                <GoldButton title="Spara resa" onPress={save} loading={saving} />
              </View>
            )}

            <View style={s.totalCard}>
              <Text style={s.totalLabel}>Totalt</Text>
              <Text style={s.totalValue}>{totalKm} km</Text>
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="car-outline" title="Inga resor registrerade ännu" subtitle="Tryck på + för att logga en resa" />}
        renderItem={({ item }) => (
          <View style={s.entry}>
            <View style={{ flex: 1 }}>
              <Text style={s.entryRoute}>{item.from_location} → {item.to_location}</Text>
              <Text style={s.entryMeta}>
                {item.date}{isAdmin ? ` · ${item.user_name}` : ''}{item.project_name ? ` · ${item.project_name}` : ''}{item.purpose ? ` · ${item.purpose}` : ''}
              </Text>
            </View>
            <Text style={s.entryKm}>{item.km} km</Text>
            <TouchableOpacity onPress={() => remove(item.id)} style={{ padding: 8 }}>
              <Ionicons name="trash-outline" size={17} color={C.onSurfaceTertiary} />
            </TouchableOpacity>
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
  entryRoute: { color: C.onSurface, fontFamily: F.semibold, fontSize: 15 },
  entryMeta: { color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 12, marginTop: 2 },
  entryKm: { color: C.brand, fontFamily: F.bold, fontSize: 16, marginHorizontal: 8 },
});
