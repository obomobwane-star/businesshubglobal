import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
import { resolveApiUrl } from './apiConfig';

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '');
}

function cleanAuthDomain(value: unknown): string {
  const cleaned = cleanEnvValue(value);
  if (!cleaned) return '';
  return cleaned.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
}

const envApiKey = cleanEnvValue(import.meta.env.VITE_FIREBASE_API_KEY);
const envAuthDomain = cleanAuthDomain(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);
const envProjectId = cleanEnvValue(import.meta.env.VITE_FIREBASE_PROJECT_ID);
const envStorageBucket = cleanEnvValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);
const envMessagingSenderId = cleanEnvValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
const envAppId = cleanEnvValue(import.meta.env.VITE_FIREBASE_APP_ID);
const envDatabaseId = cleanEnvValue(import.meta.env.VITE_FIREBASE_DATABASE_ID);

const bundledProjectId = cleanEnvValue(defaultFirebaseConfig.projectId);
const bundledAuthDomain = cleanAuthDomain(defaultFirebaseConfig.authDomain);
const bundledDatabaseId = cleanEnvValue(
  (defaultFirebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId
);

const firebaseConfig = {
  apiKey: envApiKey || cleanEnvValue(defaultFirebaseConfig.apiKey),
  authDomain: envAuthDomain || bundledAuthDomain,
  projectId: envProjectId || bundledProjectId,
  storageBucket: envStorageBucket || cleanEnvValue(defaultFirebaseConfig.storageBucket),
  messagingSenderId: envMessagingSenderId || cleanEnvValue(defaultFirebaseConfig.messagingSenderId),
  appId: envAppId || cleanEnvValue(defaultFirebaseConfig.appId),
};

const firestoreDatabaseId = envDatabaseId || bundledDatabaseId || '';

export const hasEnvFirebaseOverrides = Boolean(
  envApiKey || envAuthDomain || envProjectId || envStorageBucket || envMessagingSenderId || envAppId || envDatabaseId
);

export const envOverrideMismatch = Boolean(
  (envProjectId && envProjectId !== bundledProjectId) ||
    (envAuthDomain && envAuthDomain !== bundledAuthDomain) ||
    (envDatabaseId && envDatabaseId !== bundledDatabaseId)
);

/** Non-secret runtime diagnostics for troubleshooting Authorized Domains & config mismatches. */
export function getFirebaseRuntimeDiagnostics() {
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  return {
    hostname,
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    firestoreDatabaseId: firestoreDatabaseId || '(default)',
    usingEnvOverrides: hasEnvFirebaseOverrides,
    envOverrideMismatch,
    configSources: {
      projectId: envProjectId ? 'VITE_FIREBASE_PROJECT_ID' : 'firebase-applet-config.json',
      authDomain: envAuthDomain ? 'VITE_FIREBASE_AUTH_DOMAIN' : 'firebase-applet-config.json',
      apiKey: envApiKey ? 'VITE_FIREBASE_API_KEY' : 'firebase-applet-config.json',
      firestoreDatabaseId: envDatabaseId ? 'VITE_FIREBASE_DATABASE_ID' : 'firebase-applet-config.json',
    },
  };
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id'
);

if (typeof window !== 'undefined' && (import.meta.env.DEV || envOverrideMismatch)) {
  console.info('Firebase Runtime Diagnostics (non-secret):', getFirebaseRuntimeDiagnostics());
}

const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Optional Firebase App Check when reCAPTCHA v3 site key is configured
const recaptchaSiteKey =
  cleanEnvValue(import.meta.env.VITE_RECAPTCHA_SITE_KEY) ||
  cleanEnvValue((defaultFirebaseConfig as { recaptchaSiteKey?: string }).recaptchaSiteKey) ||
  '';

if (typeof window !== 'undefined' && recaptchaSiteKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Ignore duplicate initialization in strict mode
  }
}

export const db: Firestore =
  firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app);

export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// Persist sessions securely across browser reloads
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to Firebase default persistence if storage is restricted
  });
}

// Structured Firestore Error Diagnostics
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatUserFriendlyFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Access denied. Make sure you are signed in with a verified email address and have permission for this action.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'Daily database quota has been reached. Quota resets at midnight Pacific time.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) {
      if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied. Please verify your email address or sign in with an authorized account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return raw || 'Unable to complete the database operation. Please try again.';
}

// Startup connectivity verification against read-only sentinel
async function testConnection() {
  if (typeof window === 'undefined' || !isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration — Firestore client is offline.');
    }
  }
}
void testConnection();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithEmail(fullName: string, email: string, password: string) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (fullName.trim()) {
    await updateProfile(credential.user, { displayName: fullName.trim() });
  }
  await sendEmailVerification(credential.user).catch(() => {
    // Verification dispatch can be retried from the dashboard
  });
  return credential;
}

export async function resetPasswordByEmail(email: string) {
  return sendPasswordResetEmail(auth, email);
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) throw new Error('You must be signed in.');
  return sendEmailVerification(auth.currentUser);
}

export const logOut = () => signOut(auth);

/**
 * Authenticated API fetch helper using short-lived Firebase ID tokens in Authorization header.
 * Resolves paths via VITE_API_BASE_URL when configured for decoupled Vercel deployments.
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(resolveApiUrl(input), { ...init, headers });
}
