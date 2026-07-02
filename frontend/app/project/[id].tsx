import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform, Modal, ActivityIndicator, Linking, Dimensions,
} from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { C, F, formatSEK, PROJECT_STATUS, FALLBACK_PROJECT_IMG } from '../../src/theme';
import { Chip } from '../../src/ui';

const GRID_SIZE = (Dimensions.get('window').width - 40 - 16) / 3;

export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const isAdmin = user?.role === 'admin';

  const [project, setProject] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<any>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, ph] = await Promise.all([api(`/projects/${id}`), api(`/projects/${id}/photos`)]);
      setProject(p);
      setPhotos(ph);
    } catch {}
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const upload = async (base64: string) => {
    setUploading(true);
    try {
      await api(`/projects/${id}/photos`, { method: 'POST', body: { image_base64: base64 } });
      await load();
    } catch (e: any) {
      Alert.alert('Fel', e.message);
    } finally {
      setUploading(false);
    }
  };

  const openSettingsAlert = (what: string) => {
    Alert.alert(
      'Behörighet saknas',
      `Ge appen åtkomst till ${what} i inställningarna för att kunna lägga till bilder.`,
      [
        { text: 'Avbryt', style: 'cancel' },
        { text: 'Öppna inställningar', onPress: () => Linking.openSettings() },
      ]
    );
  };

  const pickFromGallery = async () => {
    setPickerOpen(false);
    let perm = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      if (perm.canAskAgain) {
        perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      }
      if (!perm.granted) {
        if (Platform.OS !== 'web') openSettingsAlert('bildbiblioteket');
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], quality: 0.4, base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) upload(result.assets[0].base64);
  };

  const takePhoto = async () => {
    setPickerOpen(false);
    let perm = await ImagePicker.getCameraPermissionsAsync();
    if (!perm.granted) {
      if (perm.canAskAgain) {
        perm = await ImagePicker.requestCameraPermissionsAsync();
      }
      if (!perm.granted) {
        openSettingsAlert('kameran');
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.4, base64: true });
    if (!result.canceled && result.assets[0]?.base64) upload(result.assets[0].base64);
  };

  const deletePhoto = (photoId: string) => {
    const doDelete = async () => {
      try { await api(`/photos/${photoId}`, { method: 'DELETE' }); setViewer(null); await load(); } catch {}
    };
    if (Platform.OS === 'web') { doDelete(); return; }
    Alert.alert('Ta bort bild', 'Vill du ta bort denna bild?', [
      { text: 'Avbryt', style: 'cancel' },
      { text: 'Ta bort', style: 'destructive', onPress: doDelete },
    ]);
  };

  const cycleStatus = async () => {
    if (!isAdmin || !project) return;
    const order = ['planering', 'pagaende', 'pausad', 'avslutad'];
    const next = order[(order.indexOf(project.status) + 1) % order.length];
    try {
      await api(`/projects/${id}`, { method: 'PUT', body: { ...project, status: next } });
      await load();
    } catch {}
  };

  const deleteProject = () => {
    const doDelete = async () => {
      try { await api(`/projects/${id}`, { method: 'DELETE' }); router.back(); } catch {}
    };
    if (Platform.OS === 'web') { doDelete(); return; }
    Alert.alert('Ta bort projekt', 'Detta tar bort projektet, dess bilder och material. Fortsätt?', [
      { text: 'Avbryt', style: 'cancel' },
      { text: 'Ta bort', style: 'destructive', onPress: doDelete },
    ]);
  };

  if (!project) {
    return (
      <View style={[s.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={C.brand} size="large" />
      </View>
    );
  }

  const st = PROJECT_STATUS[project.status] || PROJECT_STATUS.planering;
  const cover = photos[0]?.image_base64;

  return (
    <View style={s.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <View style={s.hero}>
          <Image
            source={{ uri: cover ? `data:image/jpeg;base64,${cover}` : FALLBACK_PROJECT_IMG }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(12,12,14,0.5)', 'transparent', 'rgba(12,12,14,0.95)']}
            locations={[0, 0.4, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={[s.heroTop, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity style={s.circleBtn} onPress={() => router.back()} testID="back-btn">
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            {isAdmin && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity style={s.circleBtn} onPress={() => router.push({ pathname: '/project/form', params: { id: project.id } })} testID="edit-project-btn">
                  <Ionicons name="pencil" size={18} color="#FFF" />
                </TouchableOpacity>
                <TouchableOpacity style={s.circleBtn} onPress={deleteProject} testID="delete-project-btn">
                  <Ionicons name="trash-outline" size={18} color={C.onError} />
                </TouchableOpacity>
              </View>
            )}
          </View>
          <View style={s.heroBottom}>
            <Chip label={st.label} bg={st.bg} fg={st.fg} onPress={isAdmin ? cycleStatus : undefined} />
            <Text style={s.heroName}>{project.name}</Text>
            {project.address ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                <Ionicons name="location-outline" size={14} color="rgba(255,255,255,0.75)" />
                <Text style={s.heroAddr}> {project.address}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={s.infoRow}>
          <InfoCard label="Timmar" value={`${project.total_hours} h`} />
          <InfoCard label="Material" value={formatSEK(project.material_cost)} />
          <InfoCard label="Bilder" value={String(photos.length)} />
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Detaljer</Text>
          <View style={s.detailCard}>
            <DetailRow icon="person-outline" label="Kund" value={project.client_name || '–'} />
            <DetailRow icon="calendar-outline" label="Startdatum" value={project.start_date || '–'} />
            <DetailRow icon="flag-outline" label="Slutdatum" value={project.end_date || '–'} last />
          </View>
          {project.description ? <Text style={s.description}>{project.description}</Text> : null}
        </View>

        <View style={s.section}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={[s.sectionTitle, { marginBottom: 0 }]}>Bilder</Text>
            <TouchableOpacity
              style={s.addPhotoBtn}
              onPress={() => (Platform.OS === 'web' ? pickFromGallery() : setPickerOpen(true))}
              disabled={uploading}
              testID="add-photo-btn"
            >
              {uploading ? <ActivityIndicator color={C.onBrand} size="small" /> : (
                <>
                  <Ionicons name="camera" size={16} color={C.onBrand} />
                  <Text style={s.addPhotoText}>Lägg till</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
          {photos.length === 0 ? (
            <Text style={{ color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 14 }}>
              Inga bilder än. Dokumentera projektet med foton.
            </Text>
          ) : (
            <View style={s.grid}>
              {photos.map((p) => (
                <TouchableOpacity key={p.id} onPress={() => setViewer(p)}>
                  <Image source={{ uri: `data:image/jpeg;base64,${p.image_base64}` }} style={s.gridImg} contentFit="cover" />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Photo source picker */}
      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <TouchableOpacity style={s.modalBg} activeOpacity={1} onPress={() => setPickerOpen(false)}>
          <View style={s.sheet}>
            <Text style={s.sheetTitle}>Lägg till bild</Text>
            <TouchableOpacity style={s.sheetItem} onPress={takePhoto}>
              <Ionicons name="camera-outline" size={22} color={C.brand} />
              <Text style={s.sheetItemText}>Ta foto</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.sheetItem} onPress={pickFromGallery}>
              <Ionicons name="images-outline" size={22} color={C.brand} />
              <Text style={s.sheetItemText}>Välj från galleri</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Photo viewer */}
      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <View style={s.viewerBg}>
          <TouchableOpacity style={[s.circleBtn, { position: 'absolute', top: insets.top + 12, left: 20, zIndex: 2 }]} onPress={() => setViewer(null)}>
            <Ionicons name="close" size={22} color="#FFF" />
          </TouchableOpacity>
          {viewer && (
            <>
              <Image source={{ uri: `data:image/jpeg;base64,${viewer.image_base64}` }} style={{ width: '100%', height: '70%' }} contentFit="contain" />
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ color: C.onSurfaceSecondary, fontFamily: F.regular, fontSize: 13 }}>
                  Uppladdad av {viewer.uploaded_by_name} · {viewer.created_at?.slice(0, 10)}
                </Text>
                {(isAdmin || viewer.uploaded_by === user?.id) && (
                  <TouchableOpacity onPress={() => deletePhoto(viewer.id)} style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="trash-outline" size={18} color={C.onError} />
                    <Text style={{ color: C.onError, fontFamily: F.semibold, fontSize: 14 }}>Ta bort bild</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}

function InfoCard({ label, value }: any) {
  return (
    <View style={s.infoCard}>
      <Text style={s.infoValue}>{value}</Text>
      <Text style={s.infoLabel}>{label}</Text>
    </View>
  );
}

function DetailRow({ icon, label, value, last }: any) {
  return (
    <View style={[s.detailRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border }]}>
      <Ionicons name={icon} size={17} color={C.brand} />
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={s.detailValue}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  hero: { height: 320 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 },
  circleBtn: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(12,12,14,0.55)',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  heroBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20 },
  heroName: { color: '#FFF', fontFamily: F.displayBold, fontSize: 28, marginTop: 10 },
  heroAddr: { color: 'rgba(255,255,255,0.75)', fontFamily: F.regular, fontSize: 14 },
  infoRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, marginTop: 16 },
  infoCard: {
    flex: 1, backgroundColor: C.surfaceSecondary, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: C.border, alignItems: 'center',
  },
  infoValue: { color: C.brand, fontFamily: F.bold, fontSize: 16 },
  infoLabel: { color: C.onSurfaceTertiary, fontFamily: F.regular, fontSize: 12, marginTop: 2 },
  section: { paddingHorizontal: 20, marginTop: 28 },
  sectionTitle: { color: C.onSurface, fontFamily: F.display, fontSize: 19, marginBottom: 12 },
  detailCard: { backgroundColor: C.surfaceSecondary, borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: C.border },
  detailRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 },
  detailLabel: { color: C.onSurfaceSecondary, fontFamily: F.regular, fontSize: 14, flex: 1 },
  detailValue: { color: C.onSurface, fontFamily: F.semibold, fontSize: 14 },
  description: { color: C.onSurfaceSecondary, fontFamily: F.regular, fontSize: 14, lineHeight: 22, marginTop: 12 },
  addPhotoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.brand,
    paddingHorizontal: 14, height: 36, borderRadius: 999,
  },
  addPhotoText: { color: C.onBrand, fontFamily: F.semibold, fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridImg: { width: GRID_SIZE, height: GRID_SIZE, borderRadius: 12, backgroundColor: C.surfaceTertiary },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: C.surfaceTertiary, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 44,
  },
  sheetTitle: { color: C.onSurface, fontFamily: F.display, fontSize: 19, marginBottom: 16 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  sheetItemText: { color: C.onSurface, fontFamily: F.medium, fontSize: 16 },
  viewerBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' },
});
