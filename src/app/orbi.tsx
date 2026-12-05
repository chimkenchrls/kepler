import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Orbi } from '../components/Orbi';
import { ProposalCards } from '../components/ProposalCards';
import { Screen } from '../components/Screen';
import { Input, Pill } from '../components/ui';
import { loadDaily } from '../db/daily';
import { getInstallId, loadSummary, runLookup } from '../db/orbi';
import { getSetting, setSetting } from '../db/settings';
import { sendToOrbi, toMessage, trimHistory, type ChatMessage } from '../orbi/chat';
import { makePost } from '../orbi/client';
import { useAmounts, useStyles, useTheme } from '../prefs';
import { today } from '../rules/dates';
import { radii, space, type Theme } from '../theme';

const INTRO = "Hi! I'm Orbi. To help you, I send your totals, your Category and Account names, and any entries I look up to Google Gemini. Ask me anything about your money, or tell me what you spent.";
const BAR = 84; // room the pinned text box needs at the end of the scroll

/** Chat with Orbi. Nothing is saved: the history lives in state until the screen closes. */
export default function OrbiScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount } = useAmounts();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<unknown[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    void getSetting(db, 'orbi_intro_seen').then((seen) => {
      if (seen) return;
      setMessages((m) => [{ from: 'orbi', mood: 'happy', text: INTRO }, ...m]);
      void setSetting(db, 'orbi_intro_seen', '1');
    });
  }, [db]);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(id);
  }, [messages, waiting]);

  async function send() {
    const message = text.trim();
    if (!message || waiting) return;
    setText('');
    setMessages((m) => [...m, { from: 'you', text: message }]);
    setWaiting(true);
    try {
      const post = makePost(await getInstallId(db));
      const sent = await sendToOrbi({ post, runLookup: (c) => runLookup(db, c) }, trimHistory(history), await loadSummary(db, today()), message);
      if (sent.ok) setHistory(sent.history);
      setMessages((m) => [...m, toMessage(sent)]);
    } catch {
      setMessages((m) => [...m, toMessage({ ok: false, text: 'Something went wrong on my side. Try again in a bit.' })]);
    } finally {
      setWaiting(false);
    }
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
      <View style={[styles.barRow, { paddingBottom: insets.bottom + 8 }]}>
        <Input value={text} onChangeText={setText} placeholder="Ask Orbi, or say what you spent" multiline style={styles.input} accessibilityLabel="Message to Orbi" />
        <Pill label="Send" onPress={send} disabled={waiting || !text.trim()} />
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
            <Text style={[t.type.body, m.from === 'you' && styles.textYou]}>{m.text}</Text>
            {m.entries && <ProposalCards entries={m.entries} onSaved={saved} />}
          </View>
        </View>
      ))}
      {waiting && (
        <View style={styles.row}>
          <View style={styles.face}><Orbi size={32} mood="thinking" /></View>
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
  input: { flex: 1, maxHeight: 120 },
});
