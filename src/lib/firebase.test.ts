import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  apps: [] as unknown[],
  initializeApp: vi.fn(),
  initializeAppCheck: vi.fn(),
  getAI: vi.fn(),
  getGenerativeModel: vi.fn(),
}));

vi.mock('firebase/app', () => ({
  getApps: () => sdk.apps,
  initializeApp: (config: unknown) => {
    sdk.initializeApp(config);
    const app = { name: 'app' };
    sdk.apps.push(app);
    return app;
  },
}));
vi.mock('firebase/app-check', () => ({
  initializeAppCheck: sdk.initializeAppCheck,
  ReCaptchaEnterpriseProvider: class {
    constructor(public siteKey: string) {}
  },
}));
vi.mock('firebase/ai', () => ({
  getAI: sdk.getAI,
  getGenerativeModel: sdk.getGenerativeModel,
  GoogleAIBackend: class {},
  InferenceMode: { PREFER_ON_DEVICE: 'prefer_on_device' },
}));

import { shaperModel } from './firebase';

describe('shaperModel', () => {
  beforeEach(() => {
    sdk.apps.length = 0;
    vi.clearAllMocks();
    sdk.getGenerativeModel.mockReturnValue({ kind: 'model' });
    delete (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean })
      .FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  it('prefers the on-device model and falls back to the cloud model', () => {
    expect(shaperModel()).toEqual({ kind: 'model' });
    const params = sdk.getGenerativeModel.mock.calls[0][1];
    expect(params.mode).toBe('prefer_on_device');
    expect(params.inCloudParams.model).toBe('gemini-3.5-flash-lite');
    expect(params.inCloudParams.generationConfig.responseMimeType).toBe('application/json');
    expect(params.onDeviceParams.promptOptions.responseConstraint).toBe(
      params.inCloudParams.generationConfig.responseJsonSchema,
    );
  });

  it('turns on App Check once and reuses the app', () => {
    shaperModel();
    shaperModel();
    expect(sdk.initializeApp).toHaveBeenCalledTimes(1);
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(1);
  });

  it('asks for a debug token only in development', () => {
    shaperModel();
    expect(
      (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN,
    ).toBe(true);
    sdk.apps.length = 0;
    delete (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean })
      .FIREBASE_APPCHECK_DEBUG_TOKEN;
    vi.stubEnv('DEV', false);
    shaperModel();
    vi.unstubAllEnvs();
    expect(
      (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN,
    ).toBeUndefined();
  });
});
