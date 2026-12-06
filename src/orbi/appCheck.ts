import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

const PROJECT_NUMBER = '546947301549';
const WAIT_MS = 10000;

let prepared: Promise<void> | null = null;

// Required here because importing it throws on a build without its native code; jest can't run a dynamic import().
async function fetchToken(hash: string): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const integrity: typeof import('@expo/app-integrity') = require('@expo/app-integrity');
  const prepare = () => (prepared ??= integrity.prepareIntegrityTokenProviderAsync(PROJECT_NUMBER).catch((e) => {
    prepared = null; // a failed prepare is tried again next time
    throw e;
  }));
  await prepare();
  try {
    return await integrity.requestIntegrityCheckAsync(hash);
  } catch {
    prepared = null; // the provider may have gone stale
    await prepare();
    return await integrity.requestIntegrityCheckAsync(hash);
  }
}

/** Google Play's proof that this is the real Kepler app, or null when it can't be had (no Play, old build, too slow). Never throws. */
export async function appCheckToken(installId: string, path: string, body: string): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, `${installId}\n${path}\n${body}`);
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        prepared = null; // a prepare that hangs must not make every later call wait too
        resolve(null);
      }, WAIT_MS);
    });
    return await Promise.race([fetchToken(hash), timeout]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
