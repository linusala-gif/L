import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, FlatList, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { C, F } from './theme';

export function Input({
  label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, autoCapitalize,
}: any) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={[s.input, multiline && { height: 88, textAlignVertical: 'top', paddingTop: 12 }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.onSurfaceTertiary}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize ?? 'sentences'}
        autoCorrect={false}
      />
    </View>
  );
}

export function GoldButton({ title, onPress, loading, variant = 'primary', style }: any) {
  return (
    <TouchableOpacity
      style={[s.btn, variant === 'ghost' && s.btnGhost, style]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.();
      }}
      disabled={loading}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'ghost' ? C.brand : C.onBrand} />
      ) : (
        <Text style={[s.btnText, variant === 'ghost' && { color: C.brand }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function Chip({ label, bg, fg, onPress, small }: any) {
  const inner = (
    <View style={[s.chip, { backgroundColor: bg }, small && { paddingVertical: 3, paddingHorizontal: 8 }]}>
      <Text style={[s.chipText, { color: fg }, small && { fontSize: 11 }]}>{label}</Text>
    </View>
  );
  if (onPress) return <TouchableOpacity onPress={onPress}>{inner}</TouchableOpacity>;
  return inner;
}

export function Segmented({ options, value, onChange }: { options: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <View style={s.seg}>
      {options.map((o) => (
        <TouchableOpacity
          key={o.key}
          style={[s.segItem, value === o.key && s.segActive]}
          onPress={() => {
            Haptics.selectionAsync();
            onChange(o.key);
          }}
        >
          <Text style={[s.segText, value === o.key && { color: C.onBrand }]}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function EmptyState({ icon, title, subtitle }: { icon: any; title: string; subtitle?: string }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={30} color={C.brand} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={s.emptySub}>{subtitle}</Text> : null}
    </View>
  );
}

export function ProjectPicker({
  projects, value, onChange, label = 'Projekt', allowNone = false,
}: {
  projects: { id: string; name: string }[];
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
  allowNone?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = projects.find((p) => p.id === value);
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={s.label}>{label}</Text>
      <TouchableOpacity style={[s.input, s.pickerBtn]} onPress={() => setOpen(true)}>
        <Text style={{ color: selected ? C.onSurface : C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 15 }}>
          {selected ? selected.name : 'Välj projekt'}
        </Text>
        <Ionicons name="chevron-down" size={18} color={C.brand} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={s.modalBg} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Välj projekt</Text>
            <FlatList
              data={projects}
              keyExtractor={(p) => p.id}
              ListHeaderComponent={
                allowNone ? (
                  <TouchableOpacity style={s.modalItem} onPress={() => { onChange(null); setOpen(false); }}>
                    <Text style={[s.modalItemText, { color: C.onSurfaceTertiary }]}>Inget projekt</Text>
                  </TouchableOpacity>
                ) : null
              }
              renderItem={({ item }) => (
                <TouchableOpacity style={s.modalItem} onPress={() => { onChange(item.id); setOpen(false); }}>
                  <Text style={s.modalItemText}>{item.name}</Text>
                  {value === item.id && <Ionicons name="checkmark" size={18} color={C.brand} />}
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={{ color: C.onSurfaceTertiary, fontFamily: F.regular, padding: 16 }}>Inga projekt än</Text>}
              style={{ maxHeight: 360 }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  label: { color: C.onSurfaceSecondary, fontFamily: F.medium, fontSize: 13, marginBottom: 6 },
  input: {
    backgroundColor: C.surfaceSecondary, borderWidth: 1, borderColor: C.border, borderRadius: 12,
    paddingHorizontal: 14, height: 50, color: C.onSurface, fontFamily: F.regular, fontSize: 15,
  },
  pickerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  btn: {
    backgroundColor: C.brand, borderRadius: 12, height: 52, alignItems: 'center', justifyContent: 'center',
  },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.brand },
  btnText: { color: C.onBrand, fontFamily: F.semibold, fontSize: 16 },
  chip: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: 999, alignSelf: 'flex-start' },
  chipText: { fontFamily: F.semibold, fontSize: 12 },
  seg: {
    flexDirection: 'row', backgroundColor: C.surfaceSecondary, borderRadius: 12, padding: 4,
    borderWidth: 1, borderColor: C.border,
  },
  segItem: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 9 },
  segActive: { backgroundColor: C.brand },
  segText: { color: C.onSurfaceSecondary, fontFamily: F.semibold, fontSize: 13 },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: C.brandTertiary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  emptyTitle: { color: C.onSurface, fontFamily: F.display, fontSize: 18, marginBottom: 6, textAlign: 'center' },
  emptySub: { color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 14, textAlign: 'center' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 24 },
  modalCard: {
    backgroundColor: C.surfaceTertiary, borderRadius: 20, padding: 16,
    borderWidth: 1, borderColor: C.border,
  },
  modalTitle: { color: C.onSurface, fontFamily: F.display, fontSize: 18, marginBottom: 8, paddingHorizontal: 8 },
  modalItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border,
  },
  modalItemText: { color: C.onSurface, fontFamily: F.regular, fontSize: 15 },
});
