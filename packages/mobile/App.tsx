import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL;

type Role = 'OWNER' | 'MANAGER' | 'STAFF' | 'ACCOUNTANT';
type User = { id: string; name: string; email: string; role: Role };
type Shop = { id: string; name: string; gstin?: string | null; logoUrl?: string | null };
type AuthData = { token: string; user: User; shop: Shop };
type ApiResponse<T> = { success: boolean; data: T; error?: { message: string } };

function brandLogoSource(url?: string | null) {
  if (url && /^(https?:\/\/|data:image\/)/i.test(url)) return { uri: url };
  if (url?.startsWith('/') && WEB_URL) return { uri: new URL(url, WEB_URL).toString() };
  return require('./assets/power-point-emblem.png');
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !body.success) throw new Error(body.error?.message ?? 'Request failed');
  return body.data;
}

export default function App() {
  const [session, setSession] = useState<AuthData | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    SecureStore.getItemAsync('power-point-token')
      .then(async (token) => {
        if (!token) return;
        const data = await request<AuthData>('/auth/me', {}, token);
        setSession({ ...data, token });
      })
      .catch(() => SecureStore.deleteItemAsync('power-point-token'))
      .finally(() => setBusy(false));
  }, []);

  const login = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing details', 'Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      const data = await request<AuthData>('/auth/mobile/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      await SecureStore.setItemAsync('power-point-token', data.token);
      setSession(data);
    } catch (error) {
      Alert.alert('Could not sign in', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    if (session?.token) await request('/auth/logout', { method: 'POST' }, session.token).catch(() => undefined);
    await SecureStore.deleteItemAsync('power-point-token');
    setSession(null);
    setPassword('');
  };

  if (busy && !session) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Image source={require('./assets/power-point-emblem.png')} style={styles.loadingLogo} resizeMode="contain" />
        <ActivityIndicator color="#e8c34d" />
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brandRow}>
            <View style={styles.logo}><Image source={brandLogoSource(session?.shop.logoUrl)} style={styles.logoImage} resizeMode="contain" /></View>
            <View>
              <Text style={styles.brand}>POWER POINT</Text>
              <Text style={styles.brandSub}>ELECTRICALS</Text>
            </View>
          </View>

          {session ? (
            <View>
              <Text style={styles.eyebrow}>WORKSPACE</Text>
              <Text style={styles.heading}>{session.shop.name}</Text>
              <Text style={styles.muted}>Signed in as {session.user.name} · {session.user.role}</Text>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Billing, wherever business happens.</Text>
                <Text style={styles.cardCopy}>Use the web dashboard for complete GST billing, inventory, payments, reports and backup management.</Text>
                {['Sales & tax invoices', 'Purchases & suppliers', 'Live stock controls', 'GST reports & ledgers'].map((label) => (
                  <View style={styles.featureRow} key={label}>
                    <Text style={styles.featureBolt}>ϟ</Text>
                    <Text style={styles.featureText}>{label}</Text>
                  </View>
                ))}
              </View>
              <Pressable style={styles.secondaryButton} onPress={logout}>
                <Text style={styles.secondaryButtonText}>SIGN OUT</Text>
              </Pressable>
            </View>
          ) : (
            <View>
              <Text style={styles.eyebrow}>WELCOME BACK</Text>
              <Text style={styles.heading}>POWER YOUR BUSINESS.</Text>
              <Text style={styles.muted}>Sign in to your shop workspace.</Text>
              <View style={styles.card}>
                <Text style={styles.label}>EMAIL ADDRESS</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  placeholder="you@example.com"
                  placeholderTextColor="#807762"
                />
                <Text style={styles.label}>PASSWORD</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="Your password"
                  placeholderTextColor="#807762"
                />
                <Pressable style={styles.button} onPress={login} disabled={busy}>
                  <Text style={styles.buttonText}>{busy ? 'SIGNING IN…' : 'SIGN IN  →'}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setEmail('owner@powerpoint.local');
                    setPassword('Demo@123');
                  }}
                >
                  <Text style={styles.demo}>Use demo owner account</Text>
                </Pressable>
              </View>
              <Text style={styles.hint}>On a physical device, set EXPO_PUBLIC_API_URL to your computer’s LAN address.</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#0b0a08' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 20 },
  loadingLogo: { width: 104, height: 104, borderRadius: 22 },
  container: { flexGrow: 1, padding: 24, paddingTop: 48, justifyContent: 'center', maxWidth: 560, width: '100%', alignSelf: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 48 },
  logo: { width: 52, height: 52, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(232,195,77,0.38)' },
  logoImage: { width: '100%', height: '100%' },
  brand: { color: '#f4efe3', fontSize: 20, fontWeight: '900', letterSpacing: 1.5 },
  brandSub: { color: '#e8c34d', fontSize: 11, fontWeight: '700', letterSpacing: 4 },
  eyebrow: { color: '#e8c34d', fontSize: 12, fontWeight: '800', letterSpacing: 2.5, marginBottom: 8 },
  heading: { color: '#f4efe3', fontSize: 34, lineHeight: 40, fontWeight: '900', letterSpacing: 0.5, marginBottom: 10 },
  muted: { color: '#aaa18e', fontSize: 15, lineHeight: 23, marginBottom: 28 },
  card: { backgroundColor: '#14120e', borderColor: 'rgba(232,195,77,0.2)', borderWidth: 1, borderRadius: 20, padding: 22 },
  cardTitle: { color: '#f4efe3', fontSize: 21, fontWeight: '800', lineHeight: 28, marginBottom: 10 },
  cardCopy: { color: '#aaa18e', fontSize: 14, lineHeight: 22, marginBottom: 22 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#29241a' },
  featureBolt: { color: '#e8c34d', fontSize: 22, fontWeight: '900' },
  featureText: { color: '#ddd5c3', fontSize: 15 },
  label: { color: '#c9c0ad', fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginBottom: 8 },
  input: { backgroundColor: '#1b1812', color: '#f4efe3', borderWidth: 1, borderColor: '#39301c', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 14, fontSize: 16, marginBottom: 20 },
  button: { backgroundColor: '#e8c34d', borderRadius: 12, alignItems: 'center', paddingVertical: 16, marginTop: 4 },
  buttonText: { color: '#17130a', fontWeight: '900', letterSpacing: 1.2 },
  secondaryButton: { borderColor: '#e8c34d', borderWidth: 1, borderRadius: 12, alignItems: 'center', paddingVertical: 15, marginTop: 18 },
  secondaryButtonText: { color: '#e8c34d', fontWeight: '900', letterSpacing: 1.2 },
  demo: { color: '#e8c34d', fontSize: 13, textAlign: 'center', marginTop: 18, textDecorationLine: 'underline' },
  hint: { color: '#807762', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 20 },
});
