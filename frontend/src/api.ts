import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

export async function api(path: string, options: { method?: string; body?: any } = {}) {
  const token = await AsyncStorage.getItem('token');
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    let detail = 'Något gick fel';
    try {
      const data = await res.json();
      if (typeof data.detail === 'string') detail = data.detail;
    } catch {}
    const err: any = new Error(detail);
    err.status = res.status;
    throw err;
  }
  return res.json();
}
