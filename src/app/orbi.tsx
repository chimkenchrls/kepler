import { useSQLiteContext } from 'expo-sqlite';
import { Camera, Mic } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Orbi } from '../components/Orbi';
import { OrbiAsk } from '../components/OrbiAsk';
import { ProposalCards } from '../components/ProposalCards';
import { Screen } from '../components/Screen';
import { TypingDots } from '../components/TypingDots';
import { Input, Pill, PRESSED } from '../components/ui';
import { loadDaily } from '../db/daily';
import { loadSummary, orbiPost, runLookup } from '../db/orbi';
import { getSetting } from '../db/settings';
import { sendToOrbi, toMessage, trimHistory, type ChatMessage } from '../orbi/chat';
import { parseMessages } from '../orbi/messages';
import { deleteFile, pickPhoto } from '../orbi/media';
import type { Messages, ReadRequest } from '../orbi/protocol';
import { photoMessage, readMedia } from '../orbi/read';
import { useVoice } from '../orbi/useVoice';
import { useAmounts, usePrefs, useStyles, useTheme } from '../prefs';
import { monthOf, today } from '../rules/dates';
import { radii, space, type Theme } from '../theme';

const allow = (what: string) => `I need the ${what} for that. You can allow it in your phone's Settings → Apps → Kepler → Permissions.`;
const OOPS = 'Something went wrong on my side. Try again in a bit.';
const BAR = 108; // room the pinned text box needs at the end of the scroll

/** Orbi starts off: ask first, and mount the chat (and its hooks) only once it's on. */
export default function OrbiScreen() {
  return usePrefs().orbi ? <OrbiChat /> : <OrbiAsk />;
}

/** Chat with Orbi. Nothing is saved: the history lives in state until the screen closes. */
function OrbiChat() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount } = useAmounts();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const { name } = usePrefs();
  // Orbi's hello is only on screen: it isn't sent, so it doesn't use a message.
  const [messages, setMessages] = useState<ChatMessage[]>([{ from: 'orbi', mood: 'happy', text: `Hi${name ? ` ${name}` : ''}! Tell me what you spent, or ask me about your money. You can type, hold 🎤 to talk, or tap 📷 to scan a receipt.` }]);
  const [history, setHistory] = useState<unknown[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [left, setLeft] = useState<Messages | null>(null);
  const voice = useVoice((data) => void readThenAsk({ kind: 'voice', mimeType: 'audio/m4a', data }), () => say(OOPS));
  const started = useRef<Promise<'ok' | 'denied' | 'busy' | 'failed'>>(null); // the release must wait for the press's start (permission prompt, prepare)
  const micSize = useRef({ width: 0, height: 0 });
  const photos = useRef<string[]>([]); // the picker's copies in the cache, deleted when the chat closes

  useEffect(() => () => photos.current.forEach(deleteFile), []);

  useEffect(() => {
    void getSetting(db, 'orbi_messages').then((saved) => setLeft(parseMessages(saved, monthOf(today()))));
  }, [db]);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(id);
  }, [messages, waiting]);

  const say = (line: string) => setMessages((m) => [...m, toMessage({ ok: false, text: line })]);

  function send() {
    const message = text.trim();
    if (!message || waiting) return;
    setText('');
    setMessages((m) => [...m, { from: 'you', text: message }]);
    void ask(message);
  }

  async function ask(message: string) {
    setWaiting(true);
    try {
      const post = orbiPost(db, setLeft);
      const sent = await sendToOrbi({ post, runLookup: (c) => runLookup(db, c) }, trimHistory(history), await loadSummary(db, today()), message);
      if (sent.ok) setHistory(sent.history);
      setMessages((m) => [...m, toMessage(sent)]);
    } catch {
      say(OOPS);
    } finally {
      setWaiting(false);
    }
  }

  /** Reads a voice note or photo into text, shows it as your bubble, then asks Orbi as if typed. On failure the box keeps its text. */
  async function readThenAsk(media: ReadRequest, image?: string) {
    setWaiting(true);
    const caption = text;
    try {
      const read = await readMedia(orbiPost(db, setLeft), media);
      if (!read.ok) {
        if (image) deleteFile(image);
        return say(read.text);
      }
      setMessages((m) => [...m, { from: 'you', text: read.text, image }]);
      if (media.kind === 'photo') setText((now) => (now === caption ? '' : now)); // keep anything typed while reading
      await ask(media.kind === 'photo' ? photoMessage(read.text, caption) : read.text);
    } catch {
      if (image) deleteFile(image);
      say(OOPS);
    } finally {
      setWaiting(false);
    }
  }

  function scan() {
    const pick = async (source: 'camera' | 'library') => {
      const photo = await pickPhoto(source).catch(() => (say(OOPS), null));
      if (photo === 'denied') return say(allow('camera'));
      if (photo) photos.current.push(photo.uri);
      if (photo) await readThenAsk({ kind: 'photo', mimeType: photo.mimeType, data: photo.data }, photo.uri);
    };
    Alert.alert('Scan', undefined, [
      { text: 'Take photo', onPress: () => void pick('camera') },
      { text: 'Choose from gallery', onPress: () => void pick('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function micIn() {
    started.current = voice.start().catch(() => (say(OOPS), 'failed' as const));
  }

  async function micOut(e: GestureResponderEvent) {
    const { locationX: x, locationY: y } = e.nativeEvent;
    const { width, height } = micSize.current;
    const result = await started.current;
    if (result === 'denied') return say(allow('microphone'));
    if (result !== 'ok') return; // 'busy': this press didn't start a recording; 'failed': already said
    // RN fires onPressOut as soon as the finger slides off, so a release outside the button is a cancel.
    if (x < 0 || y < 0 || x > width || y > height) return voice.cancel().catch(() => say(OOPS));
    if ((await voice.finish().catch(() => (say(OOPS), 'sent'))) === 'short') say('Hold to talk');
  }

  async function saved(count: number) {
    if (count === 0) return;
    const { daily } = await loadDaily(db, today()).catch(() => ({ daily: null }));
    const left = daily?.state === 'ok' ? ` ${amount(daily.left)} left for today.` : '';
    setMessages((m) => [...m, { from: 'orbi', mood: 'celebrating', text: `Saved ${count}.${left}` }]);
  }

  const lastOrbi = messages.findLastIndex((m) => m.from === 'orbi');
  const bar = (
    <KeyboardAvoidingView behavior="padding" style={styles.bar}>
      {left && <Text style={[t.type.bodySmall, styles.left]}>{left.left} of {left.of} messages left this month</Text>}
      <View style={[styles.barRow, { paddingBottom: insets.bottom + 8 }]}>
        <Pressable onPress={scan} disabled={waiting || voice.recording} accessibilityRole="button" accessibilityLabel="Scan a receipt or payment screen" style={({ pressed }) => [styles.icon, (waiting || voice.recording) && styles.disabled, pressed && PRESSED]}>
          <Camera size={22} color={t.colors.text} />
        </Pressable>
        {voice.recording
          ? <Text style={[t.type.body, styles.input, styles.listening]}>Listening… {Math.floor(voice.seconds / 60)}:{String(voice.seconds % 60).padStart(2, '0')}</Text>
          : <Input value={text} onChangeText={setText} placeholder="Ask Orbi, or say what you spent" multiline maxLength={1500} style={styles.input} accessibilityLabel="Message to Orbi" />}
        {text.trim() && !voice.recording
          ? <Pill label="Send" onPress={send} disabled={waiting} />
          : (
            <Pressable onPressIn={micIn} onPressOut={micOut} onLayout={(e) => (micSize.current = e.nativeEvent.layout)} disabled={waiting} accessibilityRole="button" accessibilityLabel="Hold to talk to Orbi" accessibilityState={{ disabled: waiting }} style={[styles.icon, waiting && styles.disabled, voice.recording && styles.iconOn]}>
              {/* pointerEvents none: touches land on the Pressable, so locationX/Y are measured from the button, not the icon */}
              <View pointerEvents="none"><Mic size={22} color={voice.recording ? t.colors.bg : t.colors.text} /></View>
            </Pressable>
          )}
      </View>
    </KeyboardAvoidingView>
  );

  return (
    <Screen header={{ title: 'Orbi', back: 'BACK' }} overlay={bar} bottom={BAR} scrollRef={scroll}>
      {messages.map((m, i) => (
        <View key={i} style={[styles.row, m.from === 'you' && styles.rowYou]}>
          {m.from === 'orbi' && (
            <View style={styles.face}>{i === lastOrbi && !waiting && <Orbi size={32} mood={m.mood} />}</View>
          )}
          <View style={[styles.bubble, m.from === 'you' && styles.bubbleYou]}>
            {m.image && <Image source={{ uri: m.image }} style={styles.photo} accessibilityLabel="Your photo" />}
            <Text style={[t.type.body, m.from === 'you' && styles.textYou]}>{m.text}</Text>
            {m.entries && <ProposalCards entries={m.entries} onSaved={saved} />}
          </View>
        </View>
      ))}
      {waiting && (
        <View style={styles.row}>
          <View style={styles.face}><Orbi size={32} mood="thinking" /></View>
          <View style={styles.bubble}><TypingDots /></View>
        </View>
      )}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  rowYou: { justifyContent: 'flex-end' },
  face: { width: 32, height: 32 },
  bubble: { flexShrink: 1, maxWidth: '80%', padding: 12, borderRadius: radii.card, backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  bubbleYou: { backgroundColor: t.colors.text },
  textYou: { color: t.colors.bg },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  barRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: space.gutter, paddingTop: 8 },
  left: { color: t.colors.muted, paddingHorizontal: space.gutter, paddingTop: 8 },
  input: { flex: 1, maxHeight: 120 },
  listening: { color: t.colors.muted, fontVariant: ['tabular-nums'] },
  icon: { width: 48, height: 48, borderRadius: radii.pill, borderWidth: 1, borderColor: t.colors.line, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: t.colors.text, borderColor: t.colors.text },
  disabled: { opacity: 0.5 },
  photo: { width: 160, height: 160, borderRadius: radii.card, marginBottom: 8 },
});
