import React, { useState } from 'react';
import {
  View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { C, F, LOGIN_BG } from '../src/theme';
import { Input, GoldButton } from '../src/ui';

export default function Login() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) { setError('Fyll i e-post och lösenord'); return; }
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <Image source={{ uri: LOGIN_BG }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={['rgba(12,12,14,0.25)', 'rgba(12,12,14,0.75)', 'rgba(12,12,14,0.98)']}
        locations={[0, 0.45, 0.8]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: 24, paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={s.brand}>BYGGKOLLEN</Text>
          <Text style={s.title}>Ditt företag.{'\n'}Full kontroll.</Text>
          <View style={s.panel}>
            <Input label="E-post" value={email} onChangeText={setEmail} placeholder="namn@foretag.se" keyboardType="email-address" autoCapitalize="none" />
            <Input label="Lösenord" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
            {error && <Text style={s.error}>{error}</Text>}
            <GoldButton title="Logga in" onPress={handleLogin} loading={loading} />
            <TouchableOpacity onPress={() => router.push('/register')} style={{ marginTop: 16, alignItems: 'center' }}>
              <Text style={s.link}>Ny medarbetare? <Text style={{ color: C.brand }}>Skapa konto</Text></Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  brand: { color: C.brand, fontFamily: F.semibold, fontSize: 13, letterSpacing: 4, marginBottom: 8 },
  title: { color: C.onSurface, fontFamily: F.displayBold, fontSize: 36, lineHeight: 42, marginBottom: 24 },
  panel: {
    backgroundColor: 'rgba(21,22,25,0.92)', borderRadius: 20, padding: 20,
    borderWidth: 1, borderColor: C.border,
  },
  error: { color: C.onError, fontFamily: F.medium, fontSize: 13, marginBottom: 12 },
  link: { color: C.onSurfaceSecondary, fontFamily: F.regular, fontSize: 14 },
});
