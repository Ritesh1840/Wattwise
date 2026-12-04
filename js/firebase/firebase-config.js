// Paste your Firebase web-app config here (Firebase console → Project settings → Your apps).
// These values are public identifiers, not secrets; access is enforced by firestore.rules.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "your_api_key",
  authDomain: "your_api_key",
  projectId: "your_api_key",
  storageBucket: "your_api_key",
  messagingSenderId: "your_api_key",
  appId: "your_api_key",
  measurementId: "your_api_key"
};
// Optional App Check: paste your reCAPTCHA v3 site key (a public value). Leave empty to skip. See README.
export const APP_CHECK_SITE_KEY = "";

export const isConfigured = !Object.values(firebaseConfig).some(v => String(v).startsWith("YOUR_"));
const app = isConfigured ? initializeApp(firebaseConfig) : null;
if (app && APP_CHECK_SITE_KEY) {
  if (location.hostname === "localhost") self.FIREBASE_APPCHECK_DEBUG_TOKEN = true; // prints a debug token in the console
  initializeAppCheck(app, { provider: new ReCaptchaV3Provider(APP_CHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
}
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
