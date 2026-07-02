import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert, Platform,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { C, F, formatSEK, FALLBACK_PROJECT_IMG } from '../../src/theme';

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api('/dashboard'));
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      signOut().then(() => router.replace('/login'));
      return;
    }
    Alert.alert('Logga ut', 'Vill du logga ut?', [
      { text: 'Avbryt', style: 'cancel' },
      { text: 'Logga ut', style: 'destructive', onPress: async () => { await signOut(); router.replace('/login'); } },
    ]);
  };

  const isAdmin = user?.role === 'admin';

  return (
    <View style={s.container}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.brand} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <View style={s.header}>
          <View>
            <Text style={s.greeting}>God dag,</Text>
            <Text style={s.name}>{user?.name}</Text>
          </View>
          <TouchableOpacity onPress={handleSignOut} style={s.iconBtn} testID="logout-btn">
            <Ionicons name="log-out-outline" size={22} color={C.brand} />
          </TouchableOpacity>
        </View>

        <View style={s.statsGrid}>
          <StatCard icon="business" label="Aktiva projekt" value={String(data?.active_projects ?? '–')} />
          <StatCard icon="time" label="Timmar denna vecka" value={data ? `${data.week_hours} h` : '–'} />
          {isAdmin ? (
            <StatCard icon="wallet" label={`Obetalt (${data?.unpaid_count ?? 0} st)`} value={data ? formatSEK(data.unpaid_total) : '–'} />
          ) : (
            <StatCard icon="cube" label="Materialkostnad" value={data ? formatSEK(data.material_cost) : '–'} />
          )}
          <StatCard icon="car" label="Km denna månad" value={data ? `${data.km_month} km` : '–'} />
        </View>

        <Text style={s.sectionTitle}>Pågående projekt</Text>
        {data?.recent_projects?.length ? (
          data.recent_projects.map((p: any) => (
            <TouchableOpacity key={p.id} style={s.projCard} activeOpacity={0.9} onPress={() => router.push(`/project/${p.id}`)}>
              <Image
                source={{ uri: p.cover_photo ? `data:image/jpeg;base64,${p.cover_photo}` : FALLBACK_PROJECT_IMG }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <LinearGradient
                colors={['transparent', 'rgba(12,12,14,0.35)', 'rgba(12,12,14,0.92)']}
                locations={[0, 0.5, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View style={s.projCardContent}>
                <Text style={s.projName}>{p.name}</Text>
                <Text style={s.projAddr}>{p.address || 'Ingen adress'}</Text>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={s.emptyBox}>
            <Text style={s.emptyText}>Inga pågående projekt just nu</Text>
            {isAdmin && (
              <TouchableOpacity onPress={() => router.push('/project/form')}>
                <Text style={{ color: C.brand, fontFamily: F.semibold, fontSize: 14, marginTop: 8 }}>+ Skapa projekt</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <Text style={s.sectionTitle}>Snabbåtgärder</Text>
        <View style={s.quickRow}>
          <QuickAction icon="time-outline" label="Rapportera tid" onPress={() => router.push('/(tabs)/time')} />
          <QuickAction icon="car-outline" label="Logga resa" onPress={() => router.push('/(tabs)/trips')} />
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({ icon, label, value }: any) {
  return (
    <View style={s.statCard}>
      <Ionicons name={icon} size={18} color={C.brand} style={{ marginBottom: 10 }} />
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress }: any) {
  return (
    <TouchableOpacity style={s.quick} onPress={onPress} activeOpacity={0.85}>
      <Ionicons name={icon} size={22} color={C.brand} />
      <Text style={s.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 24 },
  greeting: { color: C.onSurfaceSecondary, fontFamily: F.regular, fontSize: 14 },
  name: { color: C.onSurface, fontFamily: F.displayBold, fontSize: 26 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surfaceSecondary, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, gap: 0 },
  statCard: {
    width: '46%', marginHorizontal: '2%', marginBottom: 12, backgroundColor: C.surfaceSecondary,
    borderRadius: 20, padding: 16, borderWidth: 1, borderColor: C.border,
  },
  statValue: { color: C.onSurface, fontFamily: F.bold, fontSize: 22 },
  statLabel: { color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 12, marginTop: 2 },
  sectionTitle: { color: C.onSurface, fontFamily: F.display, fontSize: 19, paddingHorizontal: 20, marginTop: 20, marginBottom: 12 },
  projCard: { height: 150, borderRadius: 20, marginHorizontal: 20, marginBottom: 12, overflow: 'hidden' },
  projCardContent: { flex: 1, justifyContent: 'flex-end', padding: 16 },
  projName: { color: '#FFF', fontFamily: F.displayBold, fontSize: 20 },
  projAddr: { color: 'rgba(255,255,255,0.75)', fontFamily: F.regular, fontSize: 13, marginTop: 2 },
  emptyBox: { marginHorizontal: 20, backgroundColor: C.surfaceSecondary, borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  emptyText: { color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 14 },
  quickRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 12 },
  quick: {
    flex: 1, backgroundColor: C.brandTertiary, borderRadius: 16, padding: 16, alignItems: 'center',
    borderWidth: 1, borderColor: C.brandSecondary,
  },
  quickLabel: { color: C.onBrandTertiary, fontFamily: F.semibold, fontSize: 13, marginTop: 8 },
});
