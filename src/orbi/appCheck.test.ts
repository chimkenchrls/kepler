const mockPrepare = jest.fn();
const mockRequest = jest.fn();
const mockDigest = jest.fn();
const mockNative = jest.fn();
jest.mock('expo', () => ({ requireOptionalNativeModule: (...a: unknown[]) => mockNative(...a) }));
jest.mock('@expo/app-integrity', () => ({
  prepareIntegrityTokenProviderAsync: (...a: unknown[]) => mockPrepare(...a),
  requestIntegrityCheckAsync: (...a: unknown[]) => mockRequest(...a),
}));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: (...a: unknown[]) => mockDigest(...a),
}));

describe('appCheckToken', () => {
  let appCheckToken: typeof import('./appCheck').appCheckToken;
  beforeEach(() => {
    jest.resetModules(); // the prepared state is per module
    jest.clearAllMocks();
    mockPrepare.mockResolvedValue(undefined);
    mockRequest.mockResolvedValue('tok');
    mockDigest.mockResolvedValue('abc123');
    mockNative.mockReturnValue({});
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    appCheckToken = require('./appCheck').appCheckToken;
  });

  it('prepares with the project number and requests with the hash of install, path and body', async () => {
    expect(await appCheckToken('id', '/chat', '{"a":1}')).toBe('tok');
    expect(mockDigest).toHaveBeenCalledWith('SHA-256', 'id\n/chat\n{"a":1}');
    expect(mockPrepare).toHaveBeenCalledWith('546947301549');
    expect(mockRequest).toHaveBeenCalledWith('abc123');
  });
  it('prepares only once for two calls', async () => {
    await appCheckToken('id', '/chat', '{}');
    await appCheckToken('id', '/chat', '{}');
    expect(mockPrepare).toHaveBeenCalledTimes(1);
  });
  it('prepares again and retries once when a request fails', async () => {
    mockRequest.mockRejectedValueOnce(new Error('ERR_APP_INTEGRITY_PROVIDER_INVALID'));
    expect(await appCheckToken('id', '/chat', '{}')).toBe('tok');
    expect(mockPrepare).toHaveBeenCalledTimes(2);
    expect(mockRequest).toHaveBeenCalledTimes(2);
  });
  it('gives null when the retry fails too', async () => {
    mockRequest.mockRejectedValue(new Error('no'));
    expect(await appCheckToken('id', '/chat', '{}')).toBeNull();
    expect(mockRequest).toHaveBeenCalledTimes(2);
  });
  it('does not remember a rejected prepare', async () => {
    mockPrepare.mockRejectedValueOnce(new Error('no play'));
    expect(await appCheckToken('id', '/chat', '{}')).toBeNull();
    expect(await appCheckToken('id', '/chat', '{}')).toBe('tok');
    expect(mockPrepare).toHaveBeenCalledTimes(2);
  });
  it('gives null after 30 seconds when a request never settles', async () => {
    jest.useFakeTimers();
    try {
      mockRequest.mockReturnValue(new Promise(() => {}));
      let result: unknown;
      appCheckToken('id', '/chat', '{}').then((r) => { result = r; });
      await jest.advanceTimersByTimeAsync(29_000);
      expect(result).toBeUndefined();
      await jest.advanceTimersByTimeAsync(1_000);
      expect(result).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
  it('prepares afresh after a hung prepare timed out', async () => {
    jest.useFakeTimers();
    try {
      mockPrepare.mockReturnValueOnce(new Promise(() => {}));
      const first = appCheckToken('id', '/chat', '{}');
      await jest.advanceTimersByTimeAsync(30_000);
      expect(await first).toBeNull();
      const second = appCheckToken('id', '/chat', '{}');
      await jest.advanceTimersByTimeAsync(0);
      expect(await second).toBe('tok');
      expect(mockPrepare).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('appCheckToken without the native module', () => {
  it('gives null', async () => {
    jest.resetModules();
    jest.doMock('@expo/app-integrity', () => { throw new Error('Cannot find native module'); });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { appCheckToken } = require('./appCheck');
    expect(await appCheckToken('id', '/chat', '{}')).toBeNull();
  });
});

describe('appCheckToken with the module missing from the build', () => {
  it('gives null without requiring the package', async () => {
    jest.resetModules();
    mockNative.mockReturnValue(null);
    const required = jest.fn();
    jest.doMock('@expo/app-integrity', () => { required(); return {}; });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { appCheckToken } = require('./appCheck');
    expect(await appCheckToken('id', '/chat', '{}')).toBeNull();
    expect(mockNative).toHaveBeenCalledWith('ExpoAppIntegrity');
    expect(required).not.toHaveBeenCalled();
  });
});
