import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { C, F, PROJECT_STATUS, FALLBACK_PROJECT_IMG } from '../../src/theme';
import { Chip, EmptyState } from '../../src/ui';

export default function Projects() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [projects, setProjects] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const isAdmin = user?.role === 'admin';

  const load = useCallback(async () => {
    try { setProjects(await api('/projects')); } catch {}
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={s.container}>
      <FlatList
        data={projects}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.brand} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        ListHeaderComponent={<Text style={s.title}>Projekt</Text>}
        ListEmptyComponent={
          <EmptyState icon="business-outline" title="Inga projekt än" subtitle={isAdmin ? 'Tryck på + för att skapa ditt första projekt' : 'Inga projekt har skapats än'} />
        }
        renderItem={({ item }) => {
          const st = PROJECT_STATUS[item.status] || PROJECT_STATUS.planering;
          return (
            <TouchableOpacity style={s.card} activeOpacity={0.9} onPress={() => router.push(`/project/${item.id}`)} testID={`project-card-${item.id}`}>
              <Image
                source={{ uri: item.cover_photo ? `data:image/jpeg;base64,${item.cover_photo}` : FALLBACK_PROJECT_IMG }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <LinearGradient
                colors={['transparent', 'rgba(12,12,14,0.3)', 'rgba(12,12,14,0.95)']}
                locations={[0, 0.45, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View style={s.cardTop}>
                <Chip label={st.label} bg={st.bg} fg={st.fg} />
                {item.photo_count > 0 && (
                  <View style={s.photoCount}>
                    <Ionicons name="image" size={12} color="#FFF" />
                    <Text style={s.photoCountText}>{item.photo_count}</Text>
                  </View>
                )}
              </View>
              <View style={s.cardBottom}>
                <Text style={s.cardName}>{item.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                  <Ionicons name="location-outline" size={13} color="rgba(255,255,255,0.7)" />
                  <Text style={s.cardAddr}> {item.address || 'Ingen adress'}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      {isAdmin && (
        <TouchableOpacity style={[s.fab, { bottom: 100 }]} onPress={() => router.push('/project/form')} testID="add-project-fab">
          <Ionicons name="add" size={28} color={C.onBrand} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  title: { color: C.onSurface, fontFamily: F.displayBold, fontSize: 28, paddingHorizontal: 20, marginBottom: 16 },
  card: { height: 190, borderRadius: 20, marginHorizontal: 20, marginBottom: 16, overflow: 'hidden' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', padding: 14 },
  cardBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16 },
  cardName: { color: '#FFF', fontFamily: F.displayBold, fontSize: 22 },
  cardAddr: { color: 'rgba(255,255,255,0.7)', fontFamily: F.regular, fontSize: 13 },
  photoCount: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(12,12,14,0.6)',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
  },
  photoCountText: { color: '#FFF', fontFamily: F.medium, fontSize: 11 },
  fab: {
    position: 'absolute', right: 20, width: 56, height: 56, borderRadius: 28,
    backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center',
    shadowColor: C.brand, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
});
