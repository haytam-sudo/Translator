import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, translate, type Settings, type TranslateResponse } from './src/api';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './src/storage';

type HistoryItem = TranslateResponse & { id: string };

export default function App() {
  return (
    <SafeAreaProvider>
      <TranslatorScreen />
    </SafeAreaProvider>
  );
}

function TranslatorScreen() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [text, setText] = useState('');
  const [result, setResult] = useState<TranslateResponse | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      if (!s.username) setSettingsOpen(true);
    });
  }, []);

  async function onTranslate() {
    const input = text.trim();
    if (!input || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await translate(input, settings);
      setResult(res);
      setHistory((h) => [{ ...res, id: String(Date.now()) }, ...h].slice(0, 20));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erreur inattendue.');
      if (e instanceof ApiError && e.status === 401) setSettingsOpen(true);
    } finally {
      setLoading(false);
    }
  }

  async function onCopy() {
    if (!result) return;
    await Clipboard.setStringAsync(result.translation);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Traducteur Darija</Text>
            <Text style={styles.subtitle}>Toute langue → Darija marocaine</Text>
          </View>
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn} hitSlop={8}>
            <Text style={styles.iconBtnText}>⚙︎</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.label}>Texte source (langue détectée automatiquement)</Text>
            <TextInput
              style={styles.input}
              multiline
              placeholder="Bonjour, comment ça va ?"
              placeholderTextColor="#9aa0a6"
              value={text}
              onChangeText={setText}
              textAlignVertical="top"
            />
            <View style={styles.row}>
              <Pressable onPress={() => { setText(''); setResult(null); setError(null); }}>
                <Text style={styles.link}>Effacer</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, (!text.trim() || loading) && styles.disabled]}
                onPress={onTranslate}
                disabled={!text.trim() || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Traduire</Text>
                )}
              </Pressable>
            </View>
          </View>

          {error && (
            <View style={[styles.card, styles.errorCard]}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {result && (
            <View style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.label}>{result.targetLanguage}</Text>
                <Pressable onPress={onCopy}>
                  <Text style={styles.link}>{copied ? 'Copié ✓' : 'Copier'}</Text>
                </Pressable>
              </View>
              <Text style={styles.translation} selectable>
                {result.translation}
              </Text>
            </View>
          )}

          {history.length > 1 && (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.sectionTitle}>Historique</Text>
              {history.slice(1).map((h) => (
                <Pressable
                  key={h.id}
                  style={styles.historyItem}
                  onPress={() => { setText(h.text); setResult(h); }}
                >
                  <Text style={styles.historySource} numberOfLines={1}>{h.text}</Text>
                  <Text style={styles.historyTarget} numberOfLines={2}>{h.translation}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <SettingsModal
        visible={settingsOpen}
        initial={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={async (s) => {
          await saveSettings(s);
          setSettings(s);
          setSettingsOpen(false);
          setError(null);
        }}
      />
    </SafeAreaView>
  );
}

function SettingsModal({
  visible,
  initial,
  onClose,
  onSave,
}: {
  visible: boolean;
  initial: Settings;
  onClose: () => void;
  onSave: (s: Settings) => void;
}) {
  const [draft, setDraft] = useState(initial);
  useEffect(() => {
    if (visible) setDraft(initial);
  }, [visible, initial]);

  const field = (key: keyof Settings, label: string, props: Partial<React.ComponentProps<typeof TextInput>> = {}) => (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.field}
        value={draft[key]}
        onChangeText={(v) => setDraft({ ...draft, [key]: v })}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor="#9aa0a6"
        {...props}
      />
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>Paramètres</Text>
          {field('baseUrl', 'URL du serveur', {
            placeholder: 'http://192.168.1.19:8080/Translator-1.0-SNAPSHOT',
            keyboardType: 'url',
          })}
          <Text style={styles.hint}>
            Sur un téléphone, « localhost » désigne le téléphone lui-même : utilisez l'IP de votre
            ordinateur (ou 10.0.2.2 depuis l'émulateur Android).
          </Text>
          {field('username', "Nom d'utilisateur")}
          {field('password', 'Mot de passe', { secureTextEntry: true })}
          <View style={[styles.row, { marginTop: 8 }]}>
            <Pressable onPress={onClose}>
              <Text style={styles.link}>Annuler</Text>
            </Pressable>
            <Pressable style={styles.primaryBtn} onPress={() => onSave(draft)}>
              <Text style={styles.primaryBtnText}>Enregistrer</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const ACCENT = '#c1272d'; // Moroccan red
const GREEN = '#006233';

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f4f0' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 3,
    borderBottomColor: GREEN,
    backgroundColor: '#fff',
  },
  title: { fontSize: 22, fontWeight: '700', color: '#1f1f1f' },
  subtitle: { fontSize: 13, color: '#5f6368', marginTop: 2 },
  iconBtn: { padding: 6 },
  iconBtnText: { fontSize: 24, color: '#5f6368' },
  content: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  label: { fontSize: 13, fontWeight: '600', color: '#5f6368', marginBottom: 6 },
  input: { minHeight: 120, fontSize: 18, color: '#1f1f1f', paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { color: ACCENT, fontSize: 15, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: ACCENT,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 22,
    minWidth: 120,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.45 },
  errorCard: { backgroundColor: '#fdecea' },
  errorText: { color: '#a50e0e', fontSize: 15 },
  translation: {
    fontSize: 24,
    lineHeight: 38,
    color: '#1f1f1f',
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1f1f1f', marginBottom: 8 },
  historyItem: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  historySource: { color: '#5f6368', fontSize: 14 },
  historyTarget: { color: '#1f1f1f', fontSize: 17, textAlign: 'right', writingDirection: 'rtl', marginTop: 4 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', marginBottom: 16 },
  field: {
    borderWidth: 1,
    borderColor: '#dadce0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1f1f1f',
  },
  hint: { fontSize: 12, color: '#5f6368', marginTop: -6, marginBottom: 14 },
});
