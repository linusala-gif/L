import React, { useState } from 'react';
import {
  View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { C, F } from '../src/theme';
import { Input, GoldButton } from '../src/ui';

export default function Register() {
  const { register } = useAuth();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name || !email || !password) { setError('Fyll i alla fält'); return; }
    if (password.length < 6) { setError('Lösenordet måste vara minst 6 tecken'); return; }
    setError(null);
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} style={s.back}>
            <Ionicons name="arrow-back" size={22} color={C.onSurface} />
          </TouchableOpacity>
          <Text style={s.title}>Skapa konto</Text>
          <Text style={s.sub}>Registrera dig som medarbetare</Text>
          <Input label="Namn" value={name} onChangeText={setName} placeholder="Förnamn Efternamn" />
          <Input label="E-post" value={email} onChangeText={setEmail} placeholder="namn@foretag.se" keyboardType="email-address" autoCapitalize="none" />
          <Input label="Lösenord" value={password} onChangeText={setPassword} placeholder="Minst 6 tecken" secureTextEntry />
          {error && <Text style={s.error}>{error}</Text>}
          <GoldButton title="Skapa konto" onPress={handleRegister} loading={loading} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  back: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: C.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
  title: { color: C.onSurface, fontFamily: F.displayBold, fontSize: 30, marginBottom: 6 },
  sub: { color: C.onSurfaceSecondary, fontFamily: F.regular, fontSize: 15, marginBottom: 28 },
  error: { color: C.onError, fontFamily: F.medium, fontSize: 13, marginBottom: 12 },
});
