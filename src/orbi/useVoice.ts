import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';

import { fileToBase64 } from './media';

// HIGH_QUALITY is .m4a (AAC) on both platforms; LOW_QUALITY is 3GP on Android, which Gemini rejects. Mono 64 kbps is plenty for speech.
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 };
const MAX_MS = 60_000;
const MIN_MS = 500;

/** Hold-to-talk recording. The finished voice note goes to `onRecorded` as base64; the file is deleted either way. */
export function useVoice(onRecorded: (data: string) => void) {
  const recorder = useAudioRecorder(OPTIONS);
  const { durationMillis } = useAudioRecorderState(recorder);
  const [recording, setRecording] = useState(false);
  const startedAt = useRef(0); // 0 = not recording; guards against a second finish (release after the 60 s auto-stop)

  async function start(): Promise<'ok' | 'denied'> {
    if (!(await requestRecordingPermissionsAsync()).granted) return 'denied';
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    startedAt.current = Date.now();
    setRecording(true);
    return 'ok';
  }

  /** Stops; returns the file's URI, or null if nothing was recording. */
  async function stop() {
    if (!startedAt.current) return null;
    startedAt.current = 0;
    setRecording(false);
    await recorder.stop();
    return recorder.uri;
  }

  async function finish(): Promise<'sent' | 'short'> {
    const began = startedAt.current;
    const uri = await stop();
    if (!uri) return 'sent'; // already finished by the 60 s stop
    if (Date.now() - began < MIN_MS) {
      new File(uri).delete();
      return 'short';
    }
    onRecorded(await fileToBase64(uri));
    return 'sent';
  }

  async function cancel() {
    const uri = await stop();
    if (uri) new File(uri).delete();
  }

  // Runs on each ~500 ms state poll; uses our own clock since the polled duration can still hold the last note's value.
  useEffect(() => {
    if (recording && Date.now() - startedAt.current >= MAX_MS) finish().catch(() => undefined);
  });

  return { recording, seconds: Math.floor(durationMillis / 1000), start, finish, cancel };
}
