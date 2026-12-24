import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ADMIN_EMAIL, auth, db, sendEmailVerification, testConnection } from '../lib/firebase';
import {
  OperationType,
  handleFirestoreError,
  isOfflineOrUnavailableError,
} from '../lib/firestore-errors';

export type AuthProviderKind = 'password' | 'google.com' | 'other';

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  authProvider?: AuthProviderKind;
  ageGroup: 'kids' | 'adults';
  role: 'user' | 'parent';
  dailyAyahGoal: number;
  reminderTime?: string;
  guardianEmail?: string;
  guardianConsent: boolean;
  createdAtIso?: string;
  lastLoginAtIso?: string;
}

function resolveAuthProvider(u: User): AuthProviderKind {
  const ids = u.providerData?.map((p) => p.providerId) || [];
  if (ids.includes('google.com')) return 'google.com';
  if (ids.includes('password')) return 'password';
  return 'other';
}

function toIsoDateString(raw: unknown): string | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof (raw as { toDate?: unknown }).toDate === 'function') {
    const dt = (raw as { toDate: () => Date }).toDate();
    return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString();
  }
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? undefined : raw.toISOString();
  }
  if (typeof raw === 'string') {
    const dt = new Date(raw);
    return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString();
  }
  return undefined;
}

export interface UserSettingsDoc {
  uid: string;
  theme: 'light' | 'dark';
  preferredReciter: string;
  playbackRate: number;
  weeklyPlanDays: number;
  monthlyTargetAyahs: number;
  kidsMinimalMode: boolean;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  profile: UserProfileDoc | null;
  settings: UserSettingsDoc | null;
  dbOffline: boolean;
  refreshProfile: () => Promise<boolean>;
  resendVerificationEmail: () => Promise<void>;
  saveProfile: (partial: Partial<Omit<UserProfileDoc, 'uid'>>) => Promise<void>;
  saveSettings: (partial: Partial<Omit<UserSettingsDoc, 'uid'>>) => Promise<void>;
  deleteAllUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEFAULT_SETTINGS: Omit<UserSettingsDoc, 'uid'> = {
  theme: 'light',
  preferredReciter: 'Alafasy_128kbps',
  playbackRate: 1,
  weeklyPlanDays: 5,
  monthlyTargetAyahs: 100,
  kidsMinimalMode: false,
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [settings, setSettings] = useState<UserSettingsDoc | null>(null);
  const [dbOffline, setDbOffline] = useState(false);
  const lastLoginSyncedUidRef = useRef<string | null>(null);

  const isAdmin = Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);

  useEffect(() => {
    void testConnection().then((res) => {
      setDbOffline(res.offline);
    });
  }, []);

  const loadUserDocs = useCallback(async (u: User) => {
    const providerKind = resolveAuthProvider(u);
    const cleanEmail = (u.email || '').trim().slice(0, 160);
    const cleanPhoto = (u.photoURL || '').trim().slice(0, 600);
    const creationFallbackIso = u.metadata?.creationTime ? toIsoDateString(u.metadata.creationTime) : undefined;
    const signInFallbackIso = u.metadata?.lastSignInTime ? toIsoDateString(u.metadata.lastSignInTime) : undefined;

    try {
      const profileRef = doc(db, 'users', u.uid);
      const profileSnap = await getDoc(profileRef);
      if (profileSnap.exists()) {
        const d = profileSnap.data();
        const storedProvider: AuthProviderKind =
          d.authProvider === 'google.com' || d.authProvider === 'password' || d.authProvider === 'other'
            ? d.authProvider
            : providerKind;

        let syncedLastLoginIso = toIsoDateString(d.lastLoginAt) || signInFallbackIso;
        if (u.emailVerified && lastLoginSyncedUidRef.current !== u.uid) {
          lastLoginSyncedUidRef.current = u.uid;
          try {
            await updateDoc(profileRef, {
              email: cleanEmail,
              photoURL: cleanPhoto,
              authProvider: storedProvider,
              lastLoginAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            syncedLastLoginIso = new Date().toISOString();
          } catch (syncErr) {
            if (isOfflineOrUnavailableError(syncErr)) {
              setDbOffline(true);
            } else {
              console.warn('Could not sync lastLoginAt metadata:', syncErr);
            }
          }
        }

        setProfile({
          uid: u.uid,
          displayName: String(d.displayName || u.displayName || 'متعلم'),
          email: typeof d.email === 'string' && d.email ? d.email : cleanEmail,
          photoURL: typeof d.photoURL === 'string' && d.photoURL ? d.photoURL : cleanPhoto,
          authProvider: storedProvider,
          ageGroup: d.ageGroup === 'kids' ? 'kids' : 'adults',
          role: d.role === 'parent' ? 'parent' : 'user',
          dailyAyahGoal: Number(d.dailyAyahGoal || 5),
          reminderTime: typeof d.reminderTime === 'string' ? d.reminderTime : '',
          guardianEmail: typeof d.guardianEmail === 'string' ? d.guardianEmail : '',
          guardianConsent: Boolean(d.guardianConsent),
          createdAtIso: toIsoDateString(d.createdAt) || creationFallbackIso,
          lastLoginAtIso: syncedLastLoginIso,
        });
      } else if (u.emailVerified) {
        const nowIso = new Date().toISOString();
        const initial: UserProfileDoc = {
          uid: u.uid,
          displayName: (u.displayName || u.email?.split('@')[0] || 'متعلم').slice(0, 80),
          email: cleanEmail,
          photoURL: cleanPhoto,
          authProvider: providerKind,
          ageGroup: 'adults',
          role: 'user',
          dailyAyahGoal: 5,
          reminderTime: '06:00',
          guardianConsent: false,
          createdAtIso: creationFallbackIso || nowIso,
          lastLoginAtIso: nowIso,
        };
        await setDoc(profileRef, {
          uid: initial.uid,
          displayName: initial.displayName,
          email: cleanEmail,
          photoURL: cleanPhoto,
          authProvider: providerKind,
          ageGroup: initial.ageGroup,
          role: initial.role,
          dailyAyahGoal: initial.dailyAyahGoal,
          reminderTime: initial.reminderTime,
          guardianConsent: initial.guardianConsent,
          lastLoginAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        lastLoginSyncedUidRef.current = u.uid;
        setProfile(initial);
      } else {
        setProfile({
          uid: u.uid,
          displayName: (u.displayName || u.email?.split('@')[0] || 'متعلم').slice(0, 80),
          email: cleanEmail,
          photoURL: cleanPhoto,
          authProvider: providerKind,
          ageGroup: 'adults',
          role: 'user',
          dailyAyahGoal: 5,
          reminderTime: '06:00',
          guardianConsent: false,
          createdAtIso: creationFallbackIso,
          lastLoginAtIso: signInFallbackIso,
        });
      }

      const settingsRef = doc(db, 'user_settings', u.uid);
      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists()) {
        const s = settingsSnap.data();
        setSettings({
          uid: u.uid,
          theme: s.theme === 'dark' ? 'dark' : 'light',
          preferredReciter: String(s.preferredReciter || DEFAULT_SETTINGS.preferredReciter),
          playbackRate: Number(s.playbackRate || 1),
          weeklyPlanDays: Number(s.weeklyPlanDays || 5),
          monthlyTargetAyahs: Number(s.monthlyTargetAyahs || 100),
          kidsMinimalMode: Boolean(s.kidsMinimalMode),
        });
      } else if (u.emailVerified) {
        const initialSettings: UserSettingsDoc = { uid: u.uid, ...DEFAULT_SETTINGS };
        await setDoc(settingsRef, {
          ...initialSettings,
          updatedAt: serverTimestamp(),
        });
        setSettings(initialSettings);
      }
      setDbOffline(false);
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        setDbOffline(true);
        setProfile((prev) =>
          prev && prev.uid === u.uid
            ? prev
            : {
                uid: u.uid,
                displayName: (u.displayName || u.email?.split('@')[0] || 'متعلم').slice(0, 80),
                email: cleanEmail,
                photoURL: cleanPhoto,
                authProvider: providerKind,
                ageGroup: 'adults',
                role: 'user',
                dailyAyahGoal: 5,
                reminderTime: '06:00',
                guardianConsent: false,
                createdAtIso: creationFallbackIso,
                lastLoginAtIso: signInFallbackIso,
              },
        );
        setSettings((prev) =>
          prev && prev.uid === u.uid ? prev : { uid: u.uid, ...DEFAULT_SETTINGS },
        );
        return;
      }
      handleFirestoreError(error, OperationType.GET, `users/${u.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          await loadUserDocs(nextUser);
        } catch {
          // Keep user authenticated so verification/error banner can display gracefully
        }
      } else {
        lastLoginSyncedUidRef.current = null;
        setProfile(null);
        setSettings(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserDocs]);

  const refreshProfile = useCallback(async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    await current.getIdToken(true);
    const updated = auth.currentUser;
    if (!updated) return false;
    setUser(updated);
    try {
      await loadUserDocs(updated);
    } catch {
      // Allow UI to continue displaying current auth state gracefully
    }
    return updated.emailVerified;
  }, [loadUserDocs]);

  const resendVerificationEmail = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('يجب تسجيل الدخول أولًا.');
    if (current.emailVerified) return;
    await sendEmailVerification(current);
  }, []);

  const saveProfile = useCallback(
    async (partial: Partial<Omit<UserProfileDoc, 'uid'>>) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولًا.');
      if (!user.emailVerified) throw new Error('يرجى توثيق البريد الإلكتروني أولًا قبل حفظ البيانات.');
      const ref = doc(db, 'users', user.uid);
      const providerKind = resolveAuthProvider(user);
      const cleanEmail = (user.email || '').trim().slice(0, 160);
      const cleanPhoto = (user.photoURL || '').trim().slice(0, 600);
      const next: UserProfileDoc = {
        uid: user.uid,
        displayName: (partial.displayName ?? profile?.displayName ?? user.displayName ?? 'متعلم').trim().slice(0, 80) || 'متعلم',
        email: cleanEmail,
        photoURL: cleanPhoto,
        authProvider: profile?.authProvider ?? providerKind,
        ageGroup: partial.ageGroup ?? profile?.ageGroup ?? 'adults',
        role: partial.role ?? profile?.role ?? 'user',
        dailyAyahGoal: Math.max(1, Math.min(100, Math.round(partial.dailyAyahGoal ?? profile?.dailyAyahGoal ?? 5))),
        reminderTime: (partial.reminderTime ?? profile?.reminderTime ?? '').slice(0, 10),
        guardianEmail: (partial.guardianEmail ?? profile?.guardianEmail ?? '').slice(0, 160),
        guardianConsent: Boolean(partial.guardianConsent ?? profile?.guardianConsent ?? false),
        createdAtIso: profile?.createdAtIso,
        lastLoginAtIso: profile?.lastLoginAtIso,
      };
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            displayName: next.displayName,
            email: next.email,
            photoURL: next.photoURL,
            authProvider: next.authProvider,
            ageGroup: next.ageGroup,
            role: next.role,
            dailyAyahGoal: next.dailyAyahGoal,
            reminderTime: next.reminderTime,
            guardianEmail: next.guardianEmail,
            guardianConsent: next.guardianConsent,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            uid: next.uid,
            displayName: next.displayName,
            email: next.email,
            photoURL: next.photoURL,
            authProvider: next.authProvider,
            ageGroup: next.ageGroup,
            role: next.role,
            dailyAyahGoal: next.dailyAyahGoal,
            reminderTime: next.reminderTime,
            guardianEmail: next.guardianEmail,
            guardianConsent: next.guardianConsent,
            lastLoginAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setProfile(next);
        setDbOffline(false);
      } catch (error) {
        if (isOfflineOrUnavailableError(error)) {
          setDbOffline(true);
          throw new Error('تعذر الوصول إلى قاعدة البيانات حاليًا. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.');
        }
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    [profile, user],
  );

  const saveSettings = useCallback(
    async (partial: Partial<Omit<UserSettingsDoc, 'uid'>>) => {
      if (!user || !user.emailVerified) return;
      const ref = doc(db, 'user_settings', user.uid);
      const next: UserSettingsDoc = {
        uid: user.uid,
        theme: partial.theme ?? settings?.theme ?? 'light',
        preferredReciter: (partial.preferredReciter ?? settings?.preferredReciter ?? DEFAULT_SETTINGS.preferredReciter).slice(0, 80),
        playbackRate: Math.max(0.5, Math.min(2.0, Number(partial.playbackRate ?? settings?.playbackRate ?? 1))),
        weeklyPlanDays: Math.max(1, Math.min(7, Math.round(partial.weeklyPlanDays ?? settings?.weeklyPlanDays ?? 5))),
        monthlyTargetAyahs: Math.max(1, Math.min(6236, Math.round(partial.monthlyTargetAyahs ?? settings?.monthlyTargetAyahs ?? 100))),
        kidsMinimalMode: Boolean(partial.kidsMinimalMode ?? settings?.kidsMinimalMode ?? false),
      };
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            theme: next.theme,
            preferredReciter: next.preferredReciter,
            playbackRate: next.playbackRate,
            weeklyPlanDays: next.weeklyPlanDays,
            monthlyTargetAyahs: next.monthlyTargetAyahs,
            kidsMinimalMode: next.kidsMinimalMode,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, { ...next, updatedAt: serverTimestamp() });
        }
        setSettings(next);
        setDbOffline(false);
      } catch (error) {
        if (isOfflineOrUnavailableError(error)) {
          setDbOffline(true);
          return;
        }
        handleFirestoreError(error, OperationType.WRITE, `user_settings/${user.uid}`);
      }
    },
    [settings, user],
  );

  const deleteAllUserData = useCallback(async () => {
    if (!user) return;
    const ownedCollections: Array<[string, string]> = [
      ['memorization_progress', 'ownerId'],
      ['revision_records', 'ownerId'],
      ['recitation_sessions', 'ownerId'],
      ['quiz_attempts', 'ownerId'],
      ['achievements', 'ownerId'],
      ['notifications', 'ownerId'],
      ['family_accounts', 'parentUid'],
      ['tafsir_favorites', 'ownerId'],
      ['seerah_progress', 'ownerId'],
      ['seerah_quizzes', 'ownerId'],
      ['hadith_favorites', 'ownerId'],
      ['hadith_progress', 'ownerId'],
      ['difficult_words', 'ownerId'],
      ['mushaf_bookmarks', 'ownerId'],
    ];
    for (const [colName, ownerField] of ownedCollections) {
      try {
        const q = query(collection(db, colName), where(ownerField, '==', user.uid), limit(100));
        const snap = await getDocs(q);
        for (const d of snap.docs) {
          await deleteDoc(doc(db, colName, d.id));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, colName);
      }
    }
    try {
      await deleteDoc(doc(db, 'mushaf_progress', user.uid)).catch(() => {});
      await deleteDoc(doc(db, 'user_settings', user.uid));
      await deleteDoc(doc(db, 'users', user.uid));
      setProfile(null);
      setSettings(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}`);
    }
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        profile,
        settings,
        dbOffline,
        refreshProfile,
        resendVerificationEmail,
        saveProfile,
        saveSettings,
        deleteAllUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
