// Browser-only Firebase AI Logic client for the Task Shaper. Import it dynamically from an
// event handler so it never loads on the server.
//
// These Firebase web values are public identifiers, not secrets. App Check (reCAPTCHA
// Enterprise, restricted to micromatch.app) is what stops other sites from spending the
// project's free AI quota.
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  type GenerativeModel,
} from 'firebase/ai';
import { DRAFT_SCHEMA } from './taskShaper';

const config = {
  apiKey: 'AIzaSyAUFF0EIKaG2plggjI6gY7Hq6EWtjglwfI',
  authDomain: 'leaselookout-app.firebaseapp.com',
  projectId: 'leaselookout-app',
  appId: '1:746658236993:web:7157602ebfa83e284254c0',
};
const RECAPTCHA_SITE_KEY = '6LcIkjouAAAAANFd-2PM_unGaXuDpH4Ih4Qc_h20';
const CLOUD_MODEL = 'gemini-3.5-flash-lite';

function startApp(): FirebaseApp {
  const app = initializeApp(config);
  // In `vite dev` the SDK prints a debug token to register in the Firebase console.
  if (import.meta.env.DEV) {
    (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      true;
  }
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
  return app;
}

/** Runs on-device when Chrome has Gemini Nano, and falls back to Gemini in the cloud. */
export function shaperModel(): GenerativeModel {
  const ai = getAI(getApps()[0] ?? startApp(), { backend: new GoogleAIBackend() });
  return getGenerativeModel(ai, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      },
      promptOptions: { responseConstraint: DRAFT_SCHEMA },
    },
    inCloudParams: {
      model: CLOUD_MODEL,
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: DRAFT_SCHEMA },
    },
  });
}
