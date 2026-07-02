import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api';
import { C, F, PROJECT_STATUS } from '../../src/theme';
import { Input, GoldButton } from '../../src/ui';

export default function ProjectForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const editing = !!id;

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [clientName, setClientName] = useState('');
  const [status, setStatus] = useState('planering');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) {
      api(`/projects/${id}`).then((p) => {
        setName(p.name); setAddress(p.address); setClientName(p.client_name);
        setStatus(p.status); setStartDate(p.start_date || ''); setEndDate(p.end_date || '');
        setDescription(p.description);
      }).catch(() => {});
    }
  }, [id]);

  const save = async () => {
    if (!name.trim()) { setError('Ange projektnamn'); return; }
    setError(null);
    setSaving(true);
    try {
      const body = {
        name: name.trim(), address, client_name: clientName, status,
        start_date: startDate || null, end_date: endDate || null, description,
      };
      if (editing) {
        await api(`/projects/${id}`, { method: 'PUT', body });
      } else {
        await api('/projects', { method: 'POST', body });
      }
      router.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[s.container, { paddingTop: Platform.OS === 'ios' ? 12 : insets.top }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
          <View style={s.headerRow}>
            <Text style={s.title}>{editing ? 'Redigera projekt' : 'Nytt projekt'}</Text>
            <TouchableOpacity onPress={() => router.back()} style={s.closeBtn}>
              <Ionicons name="close" size={22} color={C.onSurface} />
            </TouchableOpacity>
          </View>

          <Input label="Projektnamn *" value={name} onChangeText={setName} placeholder="t.ex. Villa Ekbacken" />
          <Input label="Adress" value={address} onChangeText={setAddress} placeholder="Gata, ort" />
          <Input label="Kund" value={clientName} onChangeText={setClientName} placeholder="Kundens namn" />

          <Text style={s.label}>Status</Text>
          <View style={s.statusRow}>
            {Object.entries(PROJECT_STATUS).map(([key, val]) => (
              <TouchableOpacity
                key={key}
                style={[s.statusChip, status === key && { backgroundColor: C.brand, borderColor: C.brand }]}
                onPress={() => setStatus(key)}
              >
                <Text style={[s.statusChipText, status === key && { color: C.onBrand }]}>{val.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Input label="Startdatum" value={startDate} onChangeText={setStartDate} placeholder="ÅÅÅÅ-MM-DD" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Slutdatum" value={endDate} onChangeText={setEndDate} placeholder="ÅÅÅÅ-MM-DD" />
            </View>
          </View>

          <Input label="Beskrivning" value={description} onChangeText={setDescription} placeholder="Kort beskrivning av projektet" multiline />

          {error && <Text style={s.error}>{error}</Text>}
          <GoldButton title={editing ? 'Spara ändringar' : 'Skapa projekt'} onPress={save} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { color: C.onSurface, fontFamily: F.displayBold, fontSize: 26 },
  closeBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  label: { color: C.onSurfaceSecondary, fontFamily: F.medium, fontSize: 13, marginBottom: 8 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  statusChip: {
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999,
    backgroundColor: C.surfaceSecondary, borderWidth: 1, borderColor: C.border,
  },
  statusChipText: { color: C.onSurfaceSecondary, fontFamily: F.semibold, fontSize: 13 },
  error: { color: C.onError, fontFamily: F.medium, fontSize: 13, marginBottom: 12 },
});
