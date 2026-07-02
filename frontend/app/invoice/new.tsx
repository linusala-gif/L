import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform, TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api';
import { C, F, formatSEK } from '../../src/theme';
import { Input, GoldButton, ProjectPicker, Segmented } from '../../src/ui';

type Line = { description: string; quantity: string; unit_price: string };

export default function NewInvoice() {
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<'offert' | 'faktura'>('offert');
  const [customerName, setCustomerName] = useState('');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([{ description: '', quantity: '1', unit_price: '' }]);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api('/projects').then(setProjects).catch(() => {});
  }, []);

  const updateLine = (i: number, field: keyof Line, value: string) => {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, [field]: value } : l)));
  };

  const total = lines.reduce((sum, l) => {
    const q = parseFloat(l.quantity.replace(',', '.')) || 0;
    const p = parseFloat(l.unit_price.replace(',', '.')) || 0;
    return sum + q * p;
  }, 0);

  const save = async () => {
    if (!customerName.trim()) { setError('Ange kundens namn'); return; }
    const validLines = lines
      .filter((l) => l.description.trim())
      .map((l) => ({
        description: l.description.trim(),
        quantity: parseFloat(l.quantity.replace(',', '.')) || 1,
        unit_price: parseFloat(l.unit_price.replace(',', '.')) || 0,
      }));
    if (validLines.length === 0) { setError('Lägg till minst en rad med beskrivning'); return; }
    setError(null);
    setSaving(true);
    try {
      await api('/invoices', {
        method: 'POST',
        body: { type, customer_name: customerName.trim(), project_id: projectId, lines: validLines, note, status: 'utkast' },
      });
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
            <Text style={s.title}>Ny {type === 'offert' ? 'offert' : 'faktura'}</Text>
            <TouchableOpacity onPress={() => router.back()} style={s.closeBtn}>
              <Ionicons name="close" size={22} color={C.onSurface} />
            </TouchableOpacity>
          </View>

          <View style={{ marginBottom: 20 }}>
            <Segmented
              options={[{ key: 'offert', label: 'Offert' }, { key: 'faktura', label: 'Faktura' }]}
              value={type}
              onChange={(k) => setType(k as any)}
            />
          </View>

          <Input label="Kund *" value={customerName} onChangeText={setCustomerName} placeholder="Kundens namn" />
          <ProjectPicker projects={projects} value={projectId} onChange={setProjectId} label="Projekt (valfritt)" allowNone />

          <Text style={s.sectionLabel}>Rader</Text>
          {lines.map((line, i) => (
            <View key={i} style={s.lineCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={s.lineNum}>Rad {i + 1}</Text>
                {lines.length > 1 && (
                  <TouchableOpacity onPress={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}>
                    <Ionicons name="trash-outline" size={16} color={C.onSurfaceTertiary} />
                  </TouchableOpacity>
                )}
              </View>
              <TextInput
                style={s.lineInput}
                value={line.description}
                onChangeText={(v) => updateLine(i, 'description', v)}
                placeholder="Beskrivning, t.ex. Arbete 8h"
                placeholderTextColor={C.onSurfaceTertiary}
              />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                <TextInput
                  style={[s.lineInput, { flex: 1 }]}
                  value={line.quantity}
                  onChangeText={(v) => updateLine(i, 'quantity', v)}
                  placeholder="Antal"
                  placeholderTextColor={C.onSurfaceTertiary}
                  keyboardType="decimal-pad"
                />
                <TextInput
                  style={[s.lineInput, { flex: 2 }]}
                  value={line.unit_price}
                  onChangeText={(v) => updateLine(i, 'unit_price', v)}
                  placeholder="À-pris (kr)"
                  placeholderTextColor={C.onSurfaceTertiary}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          ))}
          <TouchableOpacity
            style={s.addLineBtn}
            onPress={() => setLines((prev) => [...prev, { description: '', quantity: '1', unit_price: '' }])}
          >
            <Ionicons name="add" size={18} color={C.brand} />
            <Text style={s.addLineText}>Lägg till rad</Text>
          </TouchableOpacity>

          <Input label="Anteckning (valfritt)" value={note} onChangeText={setNote} placeholder="Villkor, kommentarer..." />

          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Totalt</Text>
            <Text style={s.totalValue}>{formatSEK(total)}</Text>
          </View>

          {error && <Text style={s.error}>{error}</Text>}
          <GoldButton title={`Skapa ${type}`} onPress={save} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { color: C.onSurface, fontFamily: F.displayBold, fontSize: 26 },
  closeBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { color: C.onSurfaceSecondary, fontFamily: F.medium, fontSize: 13, marginBottom: 8 },
  lineCard: { backgroundColor: C.surfaceSecondary, borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  lineNum: { color: C.onSurfaceTertiary, fontFamily: F.semibold, fontSize: 12 },
  lineInput: {
    backgroundColor: C.surfaceTertiary, borderRadius: 10, paddingHorizontal: 12, height: 44,
    color: C.onSurface, fontFamily: F.regular, fontSize: 14, borderWidth: 1, borderColor: C.border,
  },
  addLineBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, marginBottom: 16 },
  addLineText: { color: C.brand, fontFamily: F.semibold, fontSize: 14 },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: C.brandTertiary, borderRadius: 14, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: C.brandSecondary,
  },
  totalLabel: { color: C.onBrandTertiary, fontFamily: F.medium, fontSize: 14 },
  totalValue: { color: C.brand, fontFamily: F.bold, fontSize: 22 },
  error: { color: C.onError, fontFamily: F.medium, fontSize: 13, marginBottom: 12 },
});
