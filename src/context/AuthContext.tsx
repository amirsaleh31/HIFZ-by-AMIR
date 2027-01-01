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
import {
  clearUserIndexedDbStores,
  clearUserLocalData,
  setActiveLocalScope,
} from '../lib/local-data-isolation';
import {
  cleanupStudentGroupRecords,
  deleteStudyGroupWithChildren,
} from '../lib/study-groups';
import {
  DEFAULT_RECITER_FOLDER,
  findValidReciter,
  loadPreferredReciter,
  loadPreferredReciterRecord,
  reconcileCloudAndLocalPreferredReciter,
  savePreferredReciter,
} from '../lib/preferred-reciter';
import type { StaffRole } from '../lib/rbac';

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
  /** Client-only timestamp extracted from Firestore `updatedAt` (never written back directly). */
  updatedAtMs?: number;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  staffRole: StaffRole | null;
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
  preferredReciter: DEFAULT_RECITER_FOLDER,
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
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [hasAdminClaim, setHasAdminClaim] = useState(false);
  const [dbOffline, setDbOffline] = useState(false);
  const lastLoginSyncedUidRef = useRef<string | null>(null);
  const authSeqRef = useRef<number>(0);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      (hasAdminClaim || user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()),
  );

  useEffect(() => {
    let active = true;
    const checkConnectivity = () => {
      void testConnection().then((res) => {
        if (active) setDbOffline(res.offline);
      });
    };
    const handleOffline = () => {
      if (active) setDbOffline(true);
    };
    checkConnectivity();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', checkConnectivity);
      window.addEventListener('offline', handleOffline);
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', checkConnectivity);
        window.removeEventListener('offline', handleOffline);
      }
    };
  }, []);

  const loadUserDocs = useCallback(async (u: User, seq?: number) => {
    const isStale = () => seq !== undefined && authSeqRef.current !== seq;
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

        if (isStale()) return;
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
        if (isStale()) return;
        lastLoginSyncedUidRef.current = u.uid;
        setProfile(initial);
      } else {
        if (isStale()) return;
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
        const cloudUpdatedIso = toIsoDateString(s.updatedAt);
        const cloudUpdatedAtMs = cloudUpdatedIso ? Date.parse(cloudUpdatedIso) || 0 : 0;
        const localRec = loadPreferredReciterRecord(u.uid);
        const reconciled = reconcileCloudAndLocalPreferredReciter({
          localRecord: localRec,
          cloudFolder: typeof s.preferredReciter === 'string' ? s.preferredReciter : null,
          cloudUpdatedAtMs,
        });

        if (reconciled.shouldPersistLocal) {
          savePreferredReciter(u.uid, reconciled.record.folder, {
            source: reconciled.record.source,
            updatedAtMs: reconciled.record.updatedAtMs,
          });
        }
        if (reconciled.shouldPushCloud && u.emailVerified) {
          void updateDoc(settingsRef, {
            preferredReciter: reconciled.record.folder.slice(0, 80),
            updatedAt: serverTimestamp(),
          }).catch(() => {
            // Best-effort cloud sync when offline; local remains authoritative
          });
        }

        if (isStale()) return;
        setSettings({
          uid: u.uid,
          theme: s.theme === 'dark' ? 'dark' : 'light',
          preferredReciter: reconciled.record.folder,
          playbackRate: Number(s.playbackRate || 1),
          weeklyPlanDays: Number(s.weeklyPlanDays || 5),
          monthlyTargetAyahs: Number(s.monthlyTargetAyahs || 100),
          kidsMinimalMode: Boolean(s.kidsMinimalMode),
          updatedAtMs: Math.max(cloudUpdatedAtMs, reconciled.record.updatedAtMs),
        });
      } else if (u.emailVerified) {
        const seededReciter = loadPreferredReciter(u.uid).folder;
        const initialSettings: UserSettingsDoc = {
          uid: u.uid,
          ...DEFAULT_SETTINGS,
          preferredReciter: seededReciter,
        };
        await setDoc(settingsRef, {
          theme: initialSettings.theme,
          preferredReciter: initialSettings.preferredReciter,
          playbackRate: initialSettings.playbackRate,
          weeklyPlanDays: initialSettings.weeklyPlanDays,
          monthlyTargetAyahs: initialSettings.monthlyTargetAyahs,
          kidsMinimalMode: initialSettings.kidsMinimalMode,
          updatedAt: serverTimestamp(),
        });
        if (isStale()) return;
        setSettings(initialSettings);
      }

      // Resolve elevated staff role fail-closed from Custom Claim (`admin == true`), verified owner bootstrap email, or `staff_roles/{uid}`
      if (isStale()) return;
      let tokenHasAdmin = false;
      try {
        const tokenResult = await u.getIdTokenResult();
        if (isStale()) return;
        tokenHasAdmin = tokenResult.claims?.admin === true;
      } catch {
        tokenHasAdmin = false;
      }
      setHasAdminClaim(tokenHasAdmin);
      const isOwnerOrClaimAdmin = Boolean(
        u.emailVerified &&
          (tokenHasAdmin || u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()),
      );
      if (isOwnerOrClaimAdmin) {
        setStaffRole('super_admin');
      } else if (u.emailVerified) {
        try {
          const staffSnap = await getDoc(doc(db, 'staff_roles', u.uid));
          if (isStale()) return;
          if (staffSnap.exists()) {
            const sd = staffSnap.data();
            const r = sd.role;
            if (sd.active === true && (r === 'scholar_reviewer' || r === 'researcher' || r === 'teacher')) {
              setStaffRole(r);
            } else {
              setStaffRole(null);
            }
          } else {
            setStaffRole(null);
          }
        } catch {
          if (!isStale()) setStaffRole(null);
        }
      } else {
        setStaffRole(null);
      }

      if (!isStale()) setDbOffline(false);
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
      const seq = ++authSeqRef.current;
      // Immediately isolate local storage namespaces before any state/read runs
      setActiveLocalScope(nextUser?.uid ?? null);
      setUser(nextUser);
      if (nextUser) {
        try {
          await loadUserDocs(nextUser, seq);
        } catch {
          // Keep user authenticated so verification/error banner can display gracefully
        }
      } else {
        lastLoginSyncedUidRef.current = null;
        setProfile(null);
        setSettings(null);
        setStaffRole(null);
        setHasAdminClaim(false);
      }
      if (authSeqRef.current === seq) {
        setAuthReady(true);
      }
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
      if (!user) return;
      const validPreferred =
        partial.preferredReciter !== undefined
          ? findValidReciter(partial.preferredReciter)?.folder ?? null
          : null;
      if (validPreferred) {
        savePreferredReciter(user.uid, validPreferred, { source: 'local' });
      }
      if (!user.emailVerified) return;

      const ref = doc(db, 'user_settings', user.uid);
      const nextPreferred = (
        validPreferred ??
        settings?.preferredReciter ??
        loadPreferredReciter(user.uid).folder ??
        DEFAULT_SETTINGS.preferredReciter
      ).slice(0, 80);

      const firestorePayload = {
        uid: user.uid,
        theme: partial.theme ?? settings?.theme ?? 'light',
        preferredReciter: nextPreferred,
        playbackRate: Math.max(0.5, Math.min(2.0, Number(partial.playbackRate ?? settings?.playbackRate ?? 1))),
        weeklyPlanDays: Math.max(1, Math.min(7, Math.round(partial.weeklyPlanDays ?? settings?.weeklyPlanDays ?? 5))),
        monthlyTargetAyahs: Math.max(1, Math.min(6236, Math.round(partial.monthlyTargetAyahs ?? settings?.monthlyTargetAyahs ?? 100))),
        kidsMinimalMode: Boolean(partial.kidsMinimalMode ?? settings?.kidsMinimalMode ?? false),
      };
      const nowMs = Date.now();
      const next: UserSettingsDoc = { ...firestorePayload, updatedAtMs: nowMs };
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            theme: firestorePayload.theme,
            preferredReciter: firestorePayload.preferredReciter,
            playbackRate: firestorePayload.playbackRate,
            weeklyPlanDays: firestorePayload.weeklyPlanDays,
            monthlyTargetAyahs: firestorePayload.monthlyTargetAyahs,
            kidsMinimalMode: firestorePayload.kidsMinimalMode,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, { ...firestorePayload, updatedAt: serverTimestamp() });
        }
        if (validPreferred) {
          savePreferredReciter(user.uid, validPreferred, {
            source: 'cloud',
            updatedAtMs: nowMs,
          });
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
      ['dhikr_progress', 'ownerId'],
      ['library_bookmarks', 'ownerId'],
      ['challenge_participations', 'ownerId'],
    ];

    const deleteQueryPaginated = async (colName: string, ownerField: string) => {
      const MAX_PAGES = 20;
      for (let page = 0; page < MAX_PAGES; page++) {
        const q = query(collection(db, colName), where(ownerField, '==', user.uid), limit(100));
        const snap = await getDocs(q);
        if (snap.empty) break;
        for (const d of snap.docs) {
          await deleteDoc(doc(db, colName, d.id));
        }
        if (snap.size < 100) break;
      }
    };

    for (const [colName, ownerField] of ownedCollections) {
      try {
        await deleteQueryPaginated(colName, ownerField);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, colName);
      }
    }

    // Attempt cleanup of teacher-owned study groups (child-first cascade) and student memberships/submissions
    try {
      const teacherGroupsSnap = await getDocs(
        query(collection(db, 'study_groups'), where('teacherUid', '==', user.uid), limit(50)),
      );
      for (const g of teacherGroupsSnap.docs) {
        await deleteStudyGroupWithChildren(g.id).catch(() => {});
      }
    } catch {
      // Non-teacher accounts cannot query/delete study_groups owned by others; ignore cleanly
    }

    try {
      await cleanupStudentGroupRecords(user.uid);
    } catch {
      // Best-effort cleanup of local-known student memberships and submissions
    }

    try {
      await deleteDoc(doc(db, 'mushaf_progress', user.uid)).catch(() => {});
      await deleteDoc(doc(db, 'user_settings', user.uid));
      await deleteDoc(doc(db, 'users', user.uid));
      clearUserLocalData(user.uid);
      await clearUserIndexedDbStores();
      lastLoginSyncedUidRef.current = null;
      setProfile(null);
      setSettings(null);
      setStaffRole(null);
      setHasAdminClaim(false);
    } catch (error) {
      clearUserLocalData(user.uid);
      await clearUserIndexedDbStores();
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}`);
    }
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        staffRole,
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
