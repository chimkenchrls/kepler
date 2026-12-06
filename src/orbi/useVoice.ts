import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';

import { deleteFile, fileToBase64 } from './media';

// HIGH_QUALITY is .m4a (AAC) on both platforms; LOW_QUALITY is 3GP on Android, which Gemini rejects. Mono 64 kbps is plenty for speech.
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 };
const MAX_MS = 60_000;
const MIN_MS = 500;

/**
 * Hold-to-talk recording. The finished voice note goes to `onRecorded` as base64; the file is deleted either way.
 * One recording at a time: a press while starting, recording or stopping gets 'busy' (a finger sliding back onto the button, a double tap).
 */
export function useVoice(onRecorded: (data: string) => void, onFail: () => void) {
  const recorder = useAudioRecorder(OPTIONS);
  const { durationMillis } = useAudioRecorderState(recorder);
  const [recording, setRecording] = useState(false);
  const phase = useRef<'idle' | 'starting' | 'recording' | 'stopping'>('idle');
  const startedAt = useRef(0);
  const file = useRef<string | null>(null); // the file being written, so leaving the screen mid-recording can delete it

  async function start(): Promise<'ok' | 'denied' | 'busy'> {
    if (phase.current !== 'idle') return 'busy';
    phase.current = 'starting';
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) {
        phase.current = 'idle';
        return 'denied';
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      phase.current = 'idle';
      throw e;
    }
    file.current = recorder.uri;
    startedAt.current = Date.now();
    phase.current = 'recording';
    setRecording(true);
    return 'ok';
  }

  /** Stops, then hands the file to `then`. Back to idle only after `then`, so no new press starts while the note is read. */
  async function stop<T>(then: (uri: string | null, ms: number) => Promise<T>): Promise<T | null> {
    if (phase.current !== 'recording') return null; // already stopped (the 60 s stop, then the release)
    phase.current = 'stopping';
    setRecording(false);
    const ms = Date.now() - startedAt.current;
    try {
      await recorder.stop();
      return await then(recorder.uri, ms);
    } finally {
      file.current = null;
      phase.current = 'idle';
    }
  }

  async function finish(): Promise<'sent' | 'short'> {
    const result = await stop(async (uri, ms) => {
      if (!uri) return 'sent' as const;
      if (ms < MIN_MS) {
        deleteFile(uri);
        return 'short' as const;
      }
      onRecorded(await fileToBase64(uri));
      return 'sent' as const;
    });
    return result ?? 'sent';
  }

  async function cancel() {
    await stop(async (uri) => {
      if (uri) deleteFile(uri);
    });
  }

  // Runs on each ~500 ms state poll; uses our own clock since the polled duration can still hold the last note's value.
  useEffect(() => {
    if (recording && Date.now() - startedAt.current >= MAX_MS) finish().catch(onFail);
  });

  // Leaving the screen mid-recording: the hook releases the recorder, and we delete what it wrote.
  useEffect(() => () => {
    if (file.current) deleteFile(file.current);
  }, []);

  return { recording, seconds: Math.floor(durationMillis / 1000), start, finish, cancel };
}
