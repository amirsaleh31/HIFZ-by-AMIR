import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  History,
  Info,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import {
  HADITH_COLLECTIONS,
  fetchCollectionSections,
  fetchHadithSectionItems,
  formatGradeAr,
  getHadithCollection,
  hasEmptyHadithRefMarker,
  type HadithItem,
  type HadithSectionMeta,
} from '../lib/hadith-loader';
import { sanitizeHadithPlainText, splitSafeHadithLines } from '../lib/arabic-format';
import { normalizeArabicSearch } from '../lib/tafsir-loader';
import type { AppRoute } from '../types/navigation';

interface HadithFavoriteRecord {
  id: string;
  collectionId: string;
  collectionName: string;
  hadithNumber: number;
  excerpt: string;
  createdAtMs: number;
}

interface HadithProgressRecord {
  docId: string;
  status: 'read' | 'memorized';
}

interface LastHadithState {
  collectionId: string;
  sectionId: string;
  hadithNumber: number;
}

interface HadithPageProps {
  onNavigate: (route: AppRoute) => void;
}

const LAST_HADITH_KEY = 'hifz-hadith-last-read';
const GUEST_HADITH_FAV_KEY = 'hifz-guest-hadith-favorites-v1';
const GUEST_HADITH_PROG_KEY = 'hifz-guest-hadith-progress-v1';

function readGuestHadithFavorites(): HadithFavoriteRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_HADITH_FAV_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HadithFavoriteRecord[]) : [];
  } catch {
    return [];
  }
}

function writeGuestHadithFavorites(items: HadithFavoriteRecord[]): void {
  try {
    localStorage.setItem(GUEST_HADITH_FAV_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore storage quota errors
  }
}

function readGuestHadithProgress(): Record<string, HadithProgressRecord> {
  try {
    const raw = localStorage.getItem(GUEST_HADITH_PROG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, HadithProgressRecord>) : {};
  } catch {
    return {};
  }
}

function writeGuestHadithProgress(map: Record<string, HadithProgressRecord>): void {
  try {
    localStorage.setItem(GUEST_HADITH_PROG_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function readLastHadith(): LastHadithState | null {
  try {
    const raw = localStorage.getItem(LAST_HADITH_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<LastHadithState>;
    if (
      typeof p.collectionId === 'string' &&
      getHadithCollection(p.collectionId) &&
      typeof p.sectionId === 'string' &&
      typeof p.hadithNumber === 'number'
    ) {
      return {
        collectionId: p.collectionId,
        sectionId: p.sectionId,
        hadithNumber: p.hadithNumber,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function HadithPage({ onNavigate }: HadithPageProps) {
  const { user } = useAuth();
  const initialLast = readLastHadith();

  const [collectionId, setCollectionId] = useState<string>(initialLast?.collectionId ?? 'nawawi');
  const [sectionsState, setSectionsState] = useState<{ collectionId: string; list: HadithSectionMeta[] }>({
    collectionId: '',
    list: [],
  });
  const sections = sectionsState.collectionId === collectionId ? sectionsState.list : [];
  const [sectionId, setSectionId] = useState<string>(initialLast?.sectionId ?? 'all');
  const [loadingSections, setLoadingSections] = useState<boolean>(false);

  const [hadiths, setHadiths] = useState<HadithItem[]>([]);
  const [loadingHadiths, setLoadingHadiths] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeNumber, setActiveNumber] = useState<number>(initialLast?.hadithNumber ?? 1);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sidebarPage, setSidebarPage] = useState<number>(1);
  const [largeFont, setLargeFont] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Favorites & Progress (Firestore synced when signed in & verified)
  const [favorites, setFavorites] = useState<HadithFavoriteRecord[]>([]);
  const [showFavorites, setShowFavorites] = useState<boolean>(false);
  const [progressMap, setProgressMap] = useState<Record<string, HadithProgressRecord>>({});
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingAction, setSavingAction] = useState<boolean>(false);

  const activeCollection = useMemo(
    () => getHadithCollection(collectionId) ?? HADITH_COLLECTIONS[0],
    [collectionId],
  );

  // Load sections when collection changes
  useEffect(() => {
    let active = true;
    setLoadingSections(true);
    setLoadError(null);
    fetchCollectionSections(activeCollection)
      .then((list) => {
        if (!active) return;
        const enriched = activeCollection.singleSection
          ? list
          : [
              ...list,
              {
                id: '__all__',
                title: `جميع أحاديث ${activeCollection.shortNameAr} كاملة`,
                firstNumber: list[0]?.firstNumber ?? 1,
                lastNumber: list[list.length - 1]?.lastNumber ?? 0,
              },
            ];
        setSectionsState({ collectionId: activeCollection.id, list: enriched });
        setSectionId((prev) =>
          enriched.some((s) => s.id === prev)
            ? prev
            : (enriched[0]?.id ?? (activeCollection.singleSection ? 'all' : '1')),
        );
      })
      .catch((err) => {
        if (!active) return;
        setSectionsState({ collectionId: activeCollection.id, list: [] });
        setLoadError(err instanceof Error ? err.message : 'تعذر تحميل فهرس الكتب.');
      })
      .finally(() => {
        if (active) setLoadingSections(false);
      });
    return () => {
      active = false;
    };
  }, [activeCollection]);

  // Load hadith items ONLY after sections match the active collection (prevents sections/all.min.json 404 race)
  useEffect(() => {
    if (sectionsState.collectionId !== activeCollection.id || sectionsState.list.length === 0) {
      return;
    }
    const validSection = sectionsState.list.some((s) => s.id === sectionId)
      ? sectionId
      : sectionsState.list[0].id;
    let active = true;
    setLoadingHadiths(true);
    setLoadError(null);
    fetchHadithSectionItems(activeCollection, validSection)
      .then((items) => {
        if (!active) return;
        setHadiths(items);
        setSidebarPage(1);
        setActiveNumber((prev) =>
          items.length > 0 && !items.some((h) => h.hadithnumber === prev)
            ? items[0].hadithnumber
            : prev,
        );
      })
      .catch((err) => {
        if (!active) return;
        setHadiths([]);
        setLoadError(err instanceof Error ? err.message : 'تعذر تحميل الأحاديث من المصدر.');
      })
      .finally(() => {
        if (active) setLoadingHadiths(false);
      });
    return () => {
      active = false;
    };
  }, [activeCollection, sectionId, sectionsState]);

  // Persist last reading position
  useEffect(() => {
    try {
      const state: LastHadithState = { collectionId, sectionId, hadithNumber: activeNumber };
      localStorage.setItem(LAST_HADITH_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [collectionId, sectionId, activeNumber]);

  // Load user's favorites & progress from Firestore (or localStorage for guests)
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setFavorites(readGuestHadithFavorites());
      setProgressMap(readGuestHadithProgress());
      return;
    }
    let active = true;

    const favQ = query(collection(db, 'hadith_favorites'), where('ownerId', '==', user.uid), limit(100));
    getDocs(favQ)
      .then((snap) => {
        if (!active) return;
        const list: HadithFavoriteRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            collectionId: String(data.collectionId ?? ''),
            collectionName: String(data.collectionName ?? ''),
            hadithNumber: Number(data.hadithNumber),
            excerpt: String(data.excerpt ?? ''),
            createdAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : 0,
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setFavorites(list);
      })
      .catch(() => {
        // Ignore offline/read failures silently; actions surface errors explicitly
      });

    const progQ = query(collection(db, 'hadith_progress'), where('ownerId', '==', user.uid), limit(200));
    getDocs(progQ)
      .then((snap) => {
        if (!active) return;
        const map: Record<string, HadithProgressRecord> = {};
        for (const d of snap.docs) {
          const data = d.data();
          const k = `${String(data.collectionId)}:${Number(data.hadithNumber)}`;
          map[k] = {
            docId: d.id,
            status: data.status === 'memorized' ? 'memorized' : 'read',
          };
        }
        setProgressMap(map);
      })
      .catch(() => {
        // Ignore offline/read failures silently
      });

    return () => {
      active = false;
    };
  }, [user]);

  const filteredHadiths = useMemo(() => {
    const q = normalizeArabicSearch(searchQuery);
    if (!q) return hadiths;
    return hadiths.filter(
      (h) =>
        String(h.hadithnumber) === q ||
        String(h.arabicnumber) === q ||
        normalizeArabicSearch(h.text).includes(q),
    );
  }, [hadiths, searchQuery]);

  const activeHadith = useMemo(
    () => hadiths.find((h) => h.hadithnumber === activeNumber) ?? filteredHadiths[0] ?? hadiths[0] ?? null,
    [hadiths, filteredHadiths, activeNumber],
  );

  const activeIdx = activeHadith ? hadiths.findIndex((h) => h.hadithnumber === activeHadith.hadithnumber) : -1;
  const prevHadith = activeIdx > 0 ? hadiths[activeIdx - 1] : null;
  const nextHadith = activeIdx >= 0 && activeIdx < hadiths.length - 1 ? hadiths[activeIdx + 1] : null;

  const progressKey = activeHadith ? `${collectionId}:${activeHadith.hadithnumber}` : '';
  const activeProgress = progressKey ? progressMap[progressKey] : undefined;

  const existingFavorite = useMemo(
    () =>
      activeHadith
        ? favorites.find(
            (f) => f.collectionId === collectionId && f.hadithNumber === activeHadith.hadithnumber,
          ) ?? null
        : null,
    [favorites, collectionId, activeHadith],
  );

  const memorizedCount = useMemo(
    () => Object.values(progressMap).filter((p) => p.status === 'memorized').length,
    [progressMap],
  );
  const readCount = useMemo(() => Object.keys(progressMap).length, [progressMap]);

  const handleCopyHadith = async () => {
    if (!activeHadith) return;
    const cleanBody = sanitizeHadithPlainText(activeHadith.text);
    const content = `${cleanBody}\n\n— ${activeCollection.nameAr} (حديث رقم ${activeHadith.hadithnumber})`;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusMsg({ type: 'err', text: 'تعذر النسخ التلقائي؛ يمكنك تحديد النص ونسخه يدويًا.' });
    }
  };

  const handleToggleFavorite = async () => {
    if (!activeHadith) return;
    if (!user || !user.emailVerified) {
      setStatusMsg(null);
      if (existingFavorite) {
        const next = favorites.filter((f) => f.id !== existingFavorite.id);
        setFavorites(next);
        writeGuestHadithFavorites(next);
        setStatusMsg({ type: 'ok', text: 'تمت إزالة الحديث من المفضلة المحلية.' });
      } else {
        const excerpt = sanitizeHadithPlainText(activeHadith.text).slice(0, 220);
        const localRec: HadithFavoriteRecord = {
          id: `local_${activeCollection.id}_${activeHadith.hadithnumber}`,
          collectionId: activeCollection.id,
          collectionName: activeCollection.nameAr,
          hadithNumber: activeHadith.hadithnumber,
          excerpt,
          createdAtMs: Date.now(),
        };
        const next = [localRec, ...favorites];
        setFavorites(next);
        writeGuestHadithFavorites(next);
        setStatusMsg({
          type: 'ok',
          text: user
            ? 'تم الحفظ محليًا. وثّق بريدك الإلكتروني لمزامنة المفضلة عبر أجهزتك.'
            : 'تم الحفظ محليًا على جهازك. سجّل الدخول للمزامنة عبر الأجهزة.',
        });
      }
      return;
    }

    setSavingAction(true);
    setStatusMsg(null);
    try {
      if (existingFavorite) {
        await deleteDoc(doc(db, 'hadith_favorites', existingFavorite.id));
        setFavorites((prev) => prev.filter((f) => f.id !== existingFavorite.id));
        setStatusMsg({ type: 'ok', text: 'تمت إزالة الحديث من المفضلة.' });
      } else {
        const excerpt = sanitizeHadithPlainText(activeHadith.text).slice(0, 220);
        const created = await addDoc(collection(db, 'hadith_favorites'), {
          ownerId: user.uid,
          collectionId: activeCollection.id,
          collectionName: activeCollection.nameAr,
          hadithNumber: activeHadith.hadithnumber,
          excerpt,
          createdAt: serverTimestamp(),
        });
        setFavorites((prev) => [
          {
            id: created.id,
            collectionId: activeCollection.id,
            collectionName: activeCollection.nameAr,
            hadithNumber: activeHadith.hadithnumber,
            excerpt,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        setStatusMsg({ type: 'ok', text: 'تم حفظ الحديث في المفضلة.' });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'hadith_favorites');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSetProgress = async (nextStatus: 'read' | 'memorized') => {
    if (!activeHadith) return;
    if (!user || !user.emailVerified) {
      const localId = `local_${activeCollection.id}_${activeHadith.hadithnumber}`;
      const nextMap: Record<string, HadithProgressRecord> = {
        ...progressMap,
        [progressKey]: { docId: localId, status: nextStatus },
      };
      setProgressMap(nextMap);
      writeGuestHadithProgress(nextMap);
      setStatusMsg({
        type: 'ok',
        text:
          nextStatus === 'memorized'
            ? 'تم تسجيل الحديث كمحفوظ محليًا على جهازك.'
            : 'تم تسجيل الحديث كمقروء محليًا على جهازك.',
      });
      return;
    }

    setSavingAction(true);
    setStatusMsg(null);
    const docId = activeProgress?.docId ?? `${user.uid}_${activeCollection.id}_${activeHadith.hadithnumber}`;
    const ref = doc(db, 'hadith_progress', docId);
    try {
      if (activeProgress?.docId) {
        await updateDoc(ref, { status: nextStatus, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          ownerId: user.uid,
          collectionId: activeCollection.id,
          hadithNumber: activeHadith.hadithnumber,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      setProgressMap((prev) => ({
        ...prev,
        [progressKey]: { docId, status: nextStatus },
      }));
      setStatusMsg({
        type: 'ok',
        text: nextStatus === 'memorized' ? 'تم تسجيل الحديث كمحفوظ في حسابك.' : 'تم تسجيل الحديث كمقروء في حسابك.',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `hadith_progress/${docId}`);
    } finally {
      setSavingAction(false);
    }
  };

  const handleRemoveFavorite = async (id: string) => {
    if (!user || !user.emailVerified || id.startsWith('local_')) {
      const next = favorites.filter((f) => f.id !== id);
      setFavorites(next);
      writeGuestHadithFavorites(next);
      return;
    }
    try {
      await deleteDoc(doc(db, 'hadith_favorites', id));
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `hadith_favorites/${id}`);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DCE3EE] pb-6 dark:border-[#1F3350]">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
            الأحاديث النبوية الشريفة · مصادر موثقة بدون استخدام الذكاء الاصطناعي لإنشاء أو تعديل الأحاديث
          </p>
          <h1 className="mt-1.5 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            الأحاديث النبوية الشريفة
          </h1>
          <p className="mt-2 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
            تصفّح ثمانية من أمهات كتب السنة النبوية ومختارات جوامع الكلم، مع عرض النص العربي كما ورد في المصدر، وإظهار
            درجات الحكم المرفقة عند توفرها، وحفظ المفضلة ومتابعة القراءة والحفظ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-[#52667D] tabular-nums dark:text-[#94A9C4]">
            مقروء: <strong className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{readCount}</strong> · محفوظ:{' '}
            <strong className="font-semibold text-[#12694D] dark:text-[#5CC4A0]">{memorizedCount}</strong>
          </span>
          <button
            type="button"
            onClick={() => setShowFavorites((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] bg-white px-3.5 text-xs font-medium text-[#0D1B2E] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#F1F5FA]"
          >
            <Bookmark className="h-4 w-4 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
            <span>المفضلة ({favorites.length})</span>
          </button>
        </div>
      </div>

      {/* Resume bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3EE] bg-white px-5 py-3 text-xs dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex items-center gap-2 text-[#3E5168] dark:text-[#B8C7DB]">
          <History className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <span>
            آخر موضع متابعة: <strong>{activeCollection.nameAr}</strong>
            {activeHadith && <span className="tabular-nums"> · حديث رقم {activeHadith.hadithnumber}</span>}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setLargeFont((v) => !v)}
          className="text-xs font-medium text-[#12694D] hover:underline cursor-pointer dark:text-[#5CC4A0]"
        >
          حجم الخط: {largeFont ? 'كبير' : 'مريح'}
        </button>
      </div>

      {/* Favorites Drawer */}
      {showFavorites && (
        <section className="mt-4 rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DCE3EE] dark:border-[#1F3350]">
            <h2 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">الأحاديث المحفوظة في المفضلة</h2>
            {!user && (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="text-xs font-medium text-[#12694D] underline cursor-pointer dark:text-[#5CC4A0]"
              >
                تسجيل الدخول للمزامنة
              </button>
            )}
          </div>
          {favorites.length === 0 ? (
            <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">
              {user
                ? 'لم تحفظ أي حديث في المفضلة بعد.'
                : 'لم تحفظ أي حديث محليًا بعد. يمكنك الحفظ الآن على هذا الجهاز أو تسجيل الدخول للمزامنة.'}
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#E4EAF3] p-3.5 dark:border-[#182942]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (getHadithCollection(fav.collectionId)) {
                        setCollectionId(fav.collectionId);
                        setActiveNumber(fav.hadithNumber);
                      }
                      setShowFavorites(false);
                    }}
                    className="text-right cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                      {fav.collectionName} — حديث {fav.hadithNumber}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-[#52667D] dark:text-[#94A9C4]">{fav.excerpt}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemoveFavorite(fav.id)}
                    aria-label="إزالة من المفضلة"
                    className="p-1.5 text-[#5A6E85] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Collection Selector Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {HADITH_COLLECTIONS.map((col) => {
          const active = col.id === collectionId;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => {
                setCollectionId(col.id);
                setSectionId(col.singleSection ? 'all' : '1');
                setSearchQuery('');
                setStatusMsg(null);
              }}
              className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#5CC4A0] dark:bg-[#1B7D5D]'
                  : 'border-[#C5D0E0] bg-white text-[#2B3F56] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9] dark:hover:bg-[#172B49]'
              }`}
            >
              {col.shortNameAr}
            </button>
          );
        })}
      </div>

      {/* Book/Section Picker & Search Toolbar */}
      <section className="mt-4 grid gap-4 rounded-xl border border-[#DCE3EE] bg-white p-4 sm:grid-cols-12 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        {!activeCollection.singleSection && (
          <div className="sm:col-span-6">
            <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
              الكتاب / الباب ({sections.length})
            </label>
            <select
              disabled={loadingSections || sections.length === 0}
              value={sectionId}
              onChange={(e) => {
                setSectionId(e.target.value);
                setSearchQuery('');
                setStatusMsg(null);
              }}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-sm dark:border-[#2B4469] dark:bg-[#0E1C31]"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id === '__all__' ? s.title : `${s.id}. ${s.title}`} ({s.firstNumber}–{s.lastNumber})
                </option>
              ))}
            </select>
            {activeCollection.id === 'bukhari' && sectionId === '1' && (
              <p className="mt-1.5 text-[11px] text-[#6B5A34] dark:text-[#E9CD8C]">
                كتاب بدء الوحي يضم ٧ أحاديث فقط في صحيح البخاري؛ اختر كتابًا آخر من القائمة أو «جميع أحاديث صحيح البخاري كاملة» لتصفح جميع الأحاديث.
              </p>
            )}
          </div>
        )}

        <div className={activeCollection.singleSection ? 'sm:col-span-12' : 'sm:col-span-6'}>
          <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
            ابحث برقم الحديث أو كلمة من المتن
          </label>
          <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6E85]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="مثال: 1 أو النية أو الرحمة"
              className="h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent ps-9 pe-3 text-sm dark:border-[#2B4469]"
            />
          </div>
        </div>
      </section>

      {loadError && (
        <div className="mt-5 rounded-xl border border-[#B45309]/30 bg-[#FEF6EE] p-5 text-sm text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]">
          <p className="font-semibold">الحديث غير متاح للتحقق حاليًا من المصدر الموثوق</p>
          <p className="mt-1 text-xs leading-6">
            {loadError} — أُوقف العرض لحماية الأمانة العلمية؛ ولا تُنشئ المنصة أو تنسب أي حديث بالذكاء الاصطناعي.
          </p>
        </div>
      )}

      {/* Main Split Reader */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Hadith List Sidebar */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-[#DCE3EE] bg-white p-4 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-center justify-between border-b border-[#DCE3EE] pb-3 dark:border-[#1F3350]">
              <h2 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">قائمة الأحاديث</h2>
              <span className="text-xs text-[#5A6E85] tabular-nums dark:text-[#8398B5]">
                {filteredHadiths.length} / {hadiths.length}
              </span>
            </div>

            {loadingHadiths || loadingSections ? (
              <p className="py-8 text-center text-xs text-[#52667D] dark:text-[#94A9C4]">
                جاري تحميل الأحاديث من المصدر الموثوق...
              </p>
            ) : (
              <div className="mt-3 max-h-[600px] space-y-1.5 overflow-y-auto pl-1">
                {filteredHadiths.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#52667D] dark:text-[#94A9C4]">
                    لا توجد نتائج مطابقة داخل هذا الكتاب.
                  </p>
                ) : (
                  filteredHadiths.slice((sidebarPage - 1) * 60, sidebarPage * 60).map((h) => {
                    const active = activeHadith?.hadithnumber === h.hadithnumber;
                    const p = progressMap[`${collectionId}:${h.hadithnumber}`];
                    return (
                      <button
                        key={h.hadithnumber}
                        type="button"
                        onClick={() => {
                          setActiveNumber(h.hadithnumber);
                          setStatusMsg(null);
                        }}
                        className={`w-full rounded-lg border px-3 py-2.5 text-right transition-colors cursor-pointer ${
                          active
                            ? 'border-[#12694D] bg-[#EAF1F8] text-[#0D1B2E] dark:border-[#5CC4A0] dark:bg-[#132540] dark:text-[#F1F5FA]'
                            : 'border-transparent hover:bg-[#F5F7FB] text-[#2B3F56] dark:text-[#D2DCE9] dark:hover:bg-[#1F2925]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A6E85] dark:text-[#8398B5]">
                          <span className="font-mono tabular-nums">حديث {h.hadithnumber}</span>
                          {p?.status === 'memorized' && (
                            <span className="text-[#12694D] font-medium dark:text-[#5CC4A0]">محفوظ</span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 font-editorial text-base leading-relaxed">
                          {sanitizeHadithPlainText(h.text)}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            )}
            {filteredHadiths.length > 60 && (
              <div className="mt-3 flex items-center justify-between border-t border-[#DCE3EE] pt-3 text-xs dark:border-[#1F3350]">
                <button
                  type="button"
                  disabled={sidebarPage <= 1}
                  onClick={() => setSidebarPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#C5D0E0] px-2.5 py-1 cursor-pointer disabled:opacity-40 dark:border-[#2B4469]"
                >
                  السابق
                </button>
                <span className="tabular-nums text-[#52667D] dark:text-[#94A9C4]">
                  صفحة {sidebarPage} / {Math.ceil(filteredHadiths.length / 60)}
                </span>
                <button
                  type="button"
                  disabled={sidebarPage >= Math.ceil(filteredHadiths.length / 60)}
                  onClick={() => setSidebarPage((p) => p + 1)}
                  className="rounded-lg border border-[#C5D0E0] px-2.5 py-1 cursor-pointer disabled:opacity-40 dark:border-[#2B4469]"
                >
                  التالي
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Active Hadith Reader Card */}
        <section className="space-y-5 lg:col-span-8">
          {activeHadith && !loadingHadiths ? (
            <article className="rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE3EE] pb-4 dark:border-[#1F3350]">
                <div>
                  <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">
                    {activeCollection.categoryAr} · {activeCollection.nameAr}
                  </p>
                  <h2 className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
                    حديث رقم {activeHadith.hadithnumber}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A6E85] dark:text-[#8398B5]">{activeCollection.authorAr}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyHadith()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#12694D]" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={() => void handleToggleFavorite()}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                      existingFavorite
                        ? 'border-[#9A6E1B] bg-[#FBF6EC] text-[#7D5E26] dark:border-[#E0BC6D] dark:bg-[#272116] dark:text-[#E5C98B]'
                        : 'border-[#C5D0E0] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]'
                    }`}
                  >
                    {existingFavorite ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
                    <span>{existingFavorite ? 'في المفضلة' : 'حفظ للمفضلة'}</span>
                  </button>
                </div>
              </div>

              {/* Exact Unmodified Hadith Text rendered safely line by line (no raw <br> or HTML injection) */}
              <div
                className={`mt-6 space-y-2.5 font-editorial leading-[2.2] text-[#0D1B2E] dark:text-[#F1F5FA] ${
                  largeFont ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                }`}
                dir="rtl"
              >
                {splitSafeHadithLines(activeHadith.text).map((line, lineIdx) => (
                  <p key={lineIdx}>{line}</p>
                ))}
              </div>

              {hasEmptyHadithRefMarker(activeHadith.text) && (
                <div className="mt-4 rounded-lg border border-[#E7DCC4] bg-[#FAF7F2] px-4 py-3 text-xs leading-6 text-[#5A4B32] dark:border-[#3A3222] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
                  ملاحظة توثيقية: وردت في نص المصدر الخارجي علامة تخريج بدون رقم (مثل <code>[رقم:]</code>). حرصًا على
                  الأمانة العلمية، يُعرض النص كما هو دون إضافة أو تخمين أي رقم حديث غير موثق.
                </div>
              )}

              {/* Source-provided Scholarly Gradings (never invented) */}
              {activeHadith.grades.length > 0 ? (
                <div className="mt-6 rounded-lg border border-[#E4EAF3] bg-[#FBFBF9] p-4 dark:border-[#182942] dark:bg-[#0B1728]">
                  <p className="text-xs font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    درجة الحديث كما وردت من المصدر:
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#3E5168] dark:text-[#B8C7DB]">
                    {activeHadith.grades.map((g, i) => (
                      <li key={i}>• {formatGradeAr(g)}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="mt-6 rounded-lg border border-[#E7DCC4] bg-[#FAF7F2] p-4 text-xs leading-6 text-[#5A4B32] dark:border-[#3A3222] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
                  لا يتضمن هذا المصدر حكمًا فرديًا مرفقًا للحديث. تلتزم المنصة بعدم توليد أحكام أو تصحيحات بالذكاء
                  الاصطناعي؛ يُرجى التحقق من درجة الحديث وتخريجه من الطبعات المحققة وأهل العلم المختصين.
                </div>
              )}

              {/* Read / Memorized tracking */}
              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#E4EAF3] pt-5 dark:border-[#182942]">
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={() => void handleSetProgress('read')}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-4 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    activeProgress?.status === 'read'
                      ? 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#132540] dark:text-[#5CC4A0]'
                      : 'border-[#C5D0E0] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{activeProgress?.status === 'read' ? 'مسجل كمقروء' : 'تحديد كمقروء'}</span>
                </button>

                <button
                  type="button"
                  disabled={savingAction}
                  onClick={() => void handleSetProgress('memorized')}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    activeProgress?.status === 'memorized'
                      ? 'border border-[#12694D]/40 bg-[#EAF1F8] text-[#12694D] dark:bg-[#132540] dark:text-[#5CC4A0]'
                      : 'bg-[#12694D] text-white hover:bg-[#0D523C] dark:bg-[#1B7D5D] dark:hover:bg-[#266852]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{activeProgress?.status === 'memorized' ? 'محفوظ ✓' : 'تحديد كمحفوظ'}</span>
                </button>
              </div>

              {statusMsg && (
                <p
                  className={`mt-4 rounded-lg border px-4 py-2.5 text-xs ${
                    statusMsg.type === 'ok'
                      ? 'border-[#12694D]/30 bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#A3DCC7]'
                      : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
                  }`}
                >
                  {statusMsg.text}{' '}
                  {!user && (
                    <button
                      type="button"
                      onClick={() => onNavigate('auth')}
                      className="underline font-medium cursor-pointer"
                    >
                      تسجيل الدخول
                    </button>
                  )}
                </p>
              )}

              {/* Prev / Next Hadith */}
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#DCE3EE] pt-5 dark:border-[#1F3350]">
                <button
                  type="button"
                  disabled={!prevHadith}
                  onClick={() => prevHadith && setActiveNumber(prevHadith.hadithnumber)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer disabled:opacity-40 dark:border-[#2B4469]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  <span>{prevHadith ? `حديث ${prevHadith.hadithnumber}` : 'الأول'}</span>
                </button>

                <button
                  type="button"
                  disabled={!nextHadith}
                  onClick={() => nextHadith && setActiveNumber(nextHadith.hadithnumber)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer disabled:opacity-40 dark:border-[#2B4469]"
                >
                  <span>{nextHadith ? `حديث ${nextHadith.hadithnumber}` : 'الأخير'}</span>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ) : !loadingHadiths && !loadError ? (
            <div className="rounded-xl border border-[#DCE3EE] bg-white p-8 text-center text-sm text-[#52667D] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#94A9C4]">
              اختر حديثًا من القائمة لعرض نصه وتفاصيله.
            </div>
          ) : null}

          {/* Source & Integrity Notice */}
          <article className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
              <div className="space-y-1.5 text-xs leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
                <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  منهج التوثيق والمصدر ({activeCollection.nameAr})
                </h3>
                <p>{activeCollection.defaultNoteAr}</p>
                <a
                  href={activeCollection.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#12694D] underline hover:opacity-80 dark:text-[#5CC4A0]"
                >
                  <span>مصدر البيانات المفتوح (fawazahmed0/hadith-api)</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
