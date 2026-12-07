import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Settings } from './api';

const KEY = 'translator.settings';

export const DEFAULT_SETTINGS: Settings = {
  // "localhost" on a phone is the phone itself: use your computer's LAN IP
  // (or 10.0.2.2 from the Android emulator).
  baseUrl: 'http://192.168.1.19:8080/Translator-1.0-SNAPSHOT',
  username: '',
  password: '',
};

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}
