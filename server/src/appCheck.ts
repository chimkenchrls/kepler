import { createHash } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';

const PACKAGE = 'com.chimkenchrls.kepler';
// What Google returns (tokenPayloadExternal). Everything is optional: we trust none of it until checked.
export type Payload = {
  requestDetails?: { requestPackageName?: string; requestHash?: string; timestampMillis?: string };
  appIntegrity?: { appRecognitionVerdict?: string; certificateSha256Digest?: string[] };
  deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
};
// null = Google says the token is junk; throws = we couldn't ask.
export type Decode = (token: string) => Promise<Payload | null>;
export type AppCheck = (req: { token: string; installId: string; path: string; body: string }) => Promise<boolean>;

const unpad = (s: string) => s.replace(/=+$/, '');

export function createAppCheck(decode: Decode, certs: string[], now: () => Date): AppCheck {
  const allowed = certs.map(unpad);
  return async ({ token, installId, path, body }) => {
    const refuse = (why: string) => { console.warn('app check refused:', why); return false; };
    if (!token) return refuse('no token');
    const p = await decode(token);
    if (!p) return refuse('junk token');
    const r = p.requestDetails;
    if (r?.requestPackageName !== PACKAGE) return refuse('wrong package');
    if (r.requestHash !== createHash('sha256').update(`${installId}\n${path}\n${body}`, 'utf8').digest('hex')) return refuse('request hash');
    const age = now().getTime() - Number(r.timestampMillis);
    if (!r.timestampMillis || !Number.isFinite(age) || age >= 5 * 60_000 || age < -60_000) return refuse('timestamp');
    // UNRECOGNIZED_VERSION is fine: the APK comes from a website, so the signing certificate is what proves it's ours.
    const verdict = p.appIntegrity?.appRecognitionVerdict;
    if (verdict !== 'PLAY_RECOGNIZED' && verdict !== 'UNRECOGNIZED_VERSION') return refuse(`app verdict ${verdict}`);
    const digests = p.appIntegrity?.certificateSha256Digest ?? [];
    if (!digests.length || !digests.every((d) => allowed.includes(unpad(d)))) return refuse(`certificate ${digests.join(',')}`);
    if (!p.deviceIntegrity?.deviceRecognitionVerdict?.includes('MEETS_DEVICE_INTEGRITY')) return refuse('device verdict');
    return true;
  };
}

type Request = (opts: { url: string; method: 'POST'; data: unknown; timeout: number; validateStatus: (s: number) => boolean }) => Promise<{ status: number; data: any }>;

export const googleDecode = (request: Request = (o) => new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/playintegrity'] }).request(o)): Decode =>
  async (token) => {
    const res = await request({
      url: `https://playintegrity.googleapis.com/v1/${PACKAGE}:decodeIntegrityToken`,
      method: 'POST',
      data: { integrityToken: token },
      timeout: 10_000,
      validateStatus: (s) => s === 400 || (s >= 200 && s < 300),
    });
    if (res.status === 400) {
      console.warn('Google rejected the token:', res.data?.error?.message); // a setup mistake looks the same as a junk token
      return null;
    }
    return (res.data?.tokenPayloadExternal as Payload | undefined) ?? null;
  };
