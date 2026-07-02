import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { C, F, formatSEK, INVOICE_STATUS } from '../../src/theme';
import { Input, GoldButton, ProjectPicker, EmptyState, Segmented, Chip } from '../../src/ui';

export default function Economy() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<'material' | 'fakturor'>('material');

  const [projects, setProjects] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);

  // material form
  const [mProject, setMProject] = useState<string | null>(null);
  const [mName, setMName] = useState('');
  const [mQty, setMQty] = useState('1');
  const [mUnit, setMUnit] = useState('st');
  const [mCost, setMCost] = useState('');
  const [mSupplier, setMSupplier] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [projs, mats, invs] = await Promise.all([api('/projects'), api('/materials'), api('/invoices')]);
      setProjects(projs); setMaterials(mats); setInvoices(invs);
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const saveMaterial = async () => {
    if (!mProject) { setError('Välj ett projekt'); return; }
    if (!mName) { setError('Ange materialnamn'); return; }
    const cost = parseFloat(mCost.replace(',', '.')) || 0;
    const qty = parseFloat(mQty.replace(',', '.')) || 1;
    setError(null);
    setSaving(true);
    try {
      await api('/materials', {
        method: 'POST',
        body: { project_id: mProject, name: mName, quantity: qty, unit: mUnit, cost, supplier: mSupplier },
      });
      setMName(''); setMQty('1'); setMCost(''); setMSupplier(''); setShowForm(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const removeMaterial = (id: string) => {
    const doDelete = async () => { try { await api(`/materials/${id}`, { method: 'DELETE' }); await load(); } catch {} };
    if (Platform.OS === 'web') { doDelete(); return; }
    Alert.alert('Ta bort', 'Ta bort detta material?', [
      { text: 'Avbryt', style: 'cancel' },
      { text: 'Ta bort', style: 'destructive', onPress: doDelete },
    ]);
  };

  const cycleStatus = async (inv: any) => {
    if (!isAdmin) return;
    const order = inv.type === 'offert' ? ['utkast', 'skickad', 'accepterad'] : ['utkast', 'skickad', 'betald'];
    const next = order[(order.indexOf(inv.status) + 1) % order.length];
    Haptics.selectionAsync();
    try {
      await api(`/invoices/${inv.id}/status`, { method: 'PATCH', body: { status: next } });
      await load();
    } catch {}
  };

  const removeInvoice = (id: string) => {
    const doDelete = async () => { try { await api(`/invoices/${id}`, { method: 'DELETE' }); await load(); } catch {} };
    if (Platform.OS === 'web') { doDelete(); return; }
    Alert.alert('Ta bort', 'Ta bort denna post?', [
      { text: 'Avbryt', style: 'cancel' },
      { text: 'Ta bort', style: 'destructive', onPress: doDelete },
    ]);
  };

  const totalMaterialCost = materials.reduce((sum, m) => sum + m.cost, 0);
  const data = tab === 'material' ? materials : invoices;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.container}>
      <FlatList
        data={data}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 110, paddingHorizontal: 20 }}
        ListHeaderComponent={
          <View>
            <View style={s.headerRow}>
              <Text style={s.title}>Ekonomi</Text>
              {tab === 'material' ? (
                <TouchableOpacity style={s.addBtn} onPress={() => setShowForm(!showForm)} testID="toggle-material-form">
                  <Ionicons name={showForm ? 'close' : 'add'} size={24} color={C.onBrand} />
                </TouchableOpacity>
              ) : isAdmin ? (
                <TouchableOpacity style={s.addBtn} onPress={() => router.push('/invoice/new')} testID="new-invoice-btn">
                  <Ionicons name="add" size={24} color={C.onBrand} />
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={{ marginBottom: 16 }}>
              <Segmented
                options={[{ key: 'material', label: 'Material' }, { key: 'fakturor', label: 'Offerter & Fakturor' }]}
                value={tab}
                onChange={(k) => { setTab(k as any); setShowForm(false); }}
              />
            </View>

            {tab === 'material' && showForm && (
              <View style={s.formCard}>
                <ProjectPicker projects={projects} value={mProject} onChange={setMProject} />
                <Input label="Material" value={mName} onChangeText={setMName} placeholder="t.ex. Gipsskivor" />
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Input label="Antal" value={mQty} onChangeText={setMQty} keyboardType="decimal-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input label="Enhet" value={mUnit} onChangeText={setMUnit} placeholder="st / m² / kg" />
                  </View>
                </View>
                <Input label="Kostnad (kr)" value={mCost} onChangeText={setMCost} placeholder="t.ex. 2500" keyboardType="decimal-pad" />
                <Input label="Leverantör (valfritt)" value={mSupplier} onChangeText={setMSupplier} placeholder="t.ex. Beijer" />
                {error && <Text style={s.error}>{error}</Text>}
                <GoldButton title="Spara material" onPress={saveMaterial} loading={saving} />
              </View>
            )}

            {tab === 'material' && (
              <View style={s.totalCard}>
                <Text style={s.totalLabel}>Total materialkostnad</Text>
                <Text style={s.totalValue}>{formatSEK(totalMaterialCost)}</Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          tab === 'material'
            ? <EmptyState icon="cube-outline" title="Inget material registrerat" subtitle="Tryck på + för att lägga till material" />
            : <EmptyState icon="document-text-outline" title="Inga fakturor än" subtitle={isAdmin ? 'Tryck på + för att skapa offert eller faktura' : 'Endast admin kan skapa fakturor'} />
        }
        renderItem={({ item }) =>
          tab === 'material' ? (
            <View style={s.entry}>
              <View style={{ flex: 1 }}>
                <Text style={s.entryName}>{item.name}</Text>
                <Text style={s.entryMeta}>
                  {item.quantity} {item.unit} · {item.project_name}{item.supplier ? ` · ${item.supplier}` : ''}
                </Text>
              </View>
              <Text style={s.entryCost}>{formatSEK(item.cost)}</Text>
              <TouchableOpacity onPress={() => removeMaterial(item.id)} style={{ padding: 8 }}>
                <Ionicons name="trash-outline" size={17} color={C.onSurfaceTertiary} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={s.invoiceCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={s.invoiceNumber}>{item.number}</Text>
                <Chip
                  label={INVOICE_STATUS[item.status]?.label || item.status}
                  bg={INVOICE_STATUS[item.status]?.bg || C.surfaceTertiary}
                  fg={INVOICE_STATUS[item.status]?.fg || C.onSurfaceSecondary}
                  onPress={isAdmin ? () => cycleStatus(item) : undefined}
                  small
                />
              </View>
              <Text style={s.invoiceCustomer}>{item.customer_name}</Text>
              <Text style={s.entryMeta}>
                {item.type === 'offert' ? 'Offert' : 'Faktura'}{item.project_name ? ` · ${item.project_name}` : ''} · {item.lines?.length || 0} rader
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                <Text style={s.invoiceTotal}>{formatSEK(item.total)}</Text>
                {isAdmin && (
                  <TouchableOpacity onPress={() => removeInvoice(item.id)} style={{ padding: 4 }}>
                    <Ionicons name="trash-outline" size={17} color={C.onSurfaceTertiary} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )
        }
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
  totalValue: { color: C.brand, fontFamily: F.bold, fontSize: 20 },
  entry: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceSecondary,
    borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border,
  },
  entryName: { color: C.onSurface, fontFamily: F.semibold, fontSize: 15 },
  entryMeta: { color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 12, marginTop: 2 },
  entryCost: { color: C.brand, fontFamily: F.bold, fontSize: 15, marginHorizontal: 8 },
  invoiceCard: {
    backgroundColor: C.surfaceSecondary, borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: C.border,
  },
  invoiceNumber: { color: C.onSurfaceSecondary, fontFamily: F.semibold, fontSize: 13 },
  invoiceCustomer: { color: C.onSurface, fontFamily: F.display, fontSize: 18, marginTop: 6 },
  invoiceTotal: { color: C.brand, fontFamily: F.bold, fontSize: 20 },
});
