import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  inMemoryPersistence,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

// Explicitly persist sessions across reloads, tabs, mobile browsers, and PWA launches
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    void setPersistence(auth, inMemoryPersistence).catch(() => {
      // Auth SDK keeps default fallback persistence
    });
  });
}

export const googleProvider = new GoogleAuthProvider();
// Always let the user select the intended Google account cleanly across shared devices/browsers
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const ADMIN_EMAIL = 'amirsaleh3174520@gmail.com';

export async function testConnection(): Promise<{ ok: boolean; offline: boolean }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, offline: true };
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true, offline: false };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code).toLowerCase()
        : '';
    const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
    // Permission denied on default-deny test doc confirms server reachability
    if (code === 'permission-denied' || message.includes('missing or insufficient permissions')) {
      return { ok: true, offline: false };
    }
    if (
      code === 'unavailable' ||
      code === 'deadline-exceeded' ||
      message.includes('the client is offline') ||
      message.includes('could not reach cloud firestore backend') ||
      message.includes("backend didn't respond")
    ) {
      console.warn('Firestore backend temporarily unreachable; operating in offline mode until connection resumes.');
      return { ok: false, offline: true };
    }
    return { ok: true, offline: false };
  }
}

export {
  createUserWithEmailAndPassword,
  getRedirectResult,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
};
