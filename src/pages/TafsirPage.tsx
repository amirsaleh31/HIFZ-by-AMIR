import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  History,
  Info,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import {
  loadVerifiedQuran,
  resetVerifiedQuranCache,
  verifySurahIntegrity,
  type VerifiedQuranState,
} from '../lib/quran-loader';
import {
  TAFSIR_SOURCES,
  fetchSurahTafsir,
  getTafsirSourceMeta,
  hasDocumentedAsbabMention,
  normalizeArabicSearch,
  type LoadedSurahTafsir,
} from '../lib/tafsir-loader';
import { formatAyahCount, formatRevelationTypeAr } from '../lib/arabic-format';
import type { AppRoute } from '../types/navigation';

interface TafsirFavoriteRecord {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  sourceSlug: string;
  sourceName: string;
  excerpt: string;
  createdAtMs: number;
}

interface LastReadPosition {
  surahNumber: number;
  ayahNumber: number;
  sourceSlug: string;
}

interface TafsirPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenMemorize: (surah: number, ayah: number) => void;
  initialTarget?: { surah: number; ayah: number } | null;
}

const LAST_READ_KEY = 'hifz-tafsir-last-read';
const GUEST_TAFSIR_FAV_KEY = 'hifz-guest-tafsir-favorites-v1';

function readGuestTafsirFavorites(): TafsirFavoriteRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_TAFSIR_FAV_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TafsirFavoriteRecord[]) : [];
  } catch {
    return [];
  }
}

function writeGuestTafsirFavorites(items: TafsirFavoriteRecord[]): void {
  try {
    localStorage.setItem(GUEST_TAFSIR_FAV_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // ignore storage errors
  }
}

function readLastPosition(): LastReadPosition | null {
  try {
    const raw = localStorage.getItem(LAST_READ_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastReadPosition>;
    if (
      typeof parsed.surahNumber === 'number' &&
      parsed.surahNumber >= 1 &&
      parsed.surahNumber <= 114 &&
      typeof parsed.ayahNumber === 'number' &&
      parsed.ayahNumber >= 1 &&
      typeof parsed.sourceSlug === 'string'
    ) {
      return {
        surahNumber: parsed.surahNumber,
        ayahNumber: parsed.ayahNumber,
        sourceSlug: getTafsirSourceMeta(parsed.sourceSlug) ? parsed.sourceSlug : TAFSIR_SOURCES[0].slug,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function TafsirPage({ onNavigate, onOpenMemorize, initialTarget }: TafsirPageProps) {
  const { user } = useAuth();
  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [quranError, setQuranError] = useState<string | null>(null);
  const [quranRetryNonce, setQuranRetryNonce] = useState<number>(0);
  const [surahVerified, setSurahVerified] = useState<boolean | null>(null);

  const [lastRead, setLastRead] = useState<LastReadPosition | null>(readLastPosition);
  const [surahNumber, setSurahNumber] = useState<number>(() => initialTarget?.surah ?? readLastPosition()?.surahNumber ?? 1);
  const [selectedAyah, setSelectedAyah] = useState<number>(() => initialTarget?.ayah ?? readLastPosition()?.ayahNumber ?? 1);
  const [sourceSlug, setSourceSlug] = useState<string>(() => readLastPosition()?.sourceSlug ?? TAFSIR_SOURCES[0].slug);

  const [searchText, setSearchText] = useState<string>('');
  const [tafsirData, setTafsirData] = useState<LoadedSurahTafsir | null>(null);
  const [ibnKathirData, setIbnKathirData] = useState<LoadedSurahTafsir | null>(null);
  const [loadingTafsir, setLoadingTafsir] = useState<boolean>(false);
  const [tafsirError, setTafsirError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState<number>(0);

  const [favorites, setFavorites] = useState<TafsirFavoriteRecord[]>([]);
  const [showFavorites, setShowFavorites] = useState<boolean>(false);
  const [favMsg, setFavMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingFav, setSavingFav] = useState<boolean>(false);

  // Sync incoming cross-link target from MemorizePage
  useEffect(() => {
    if (initialTarget) {
      setSurahNumber(initialTarget.surah);
      setSelectedAyah(initialTarget.ayah);
    }
  }, [initialTarget]);

  // Load verified Quran bundle
  useEffect(() => {
    let active = true;
    setQuranError(null);
    loadVerifiedQuran()
      .then((state) => {
        if (!active) return;
        setQuran(state);
        setQuranError(null);
      })
      .catch((err) => {
        if (!active) return;
        setQuranError(err instanceof Error ? err.message : 'تعذر التحقق من نص القرآن.');
      });
    return () => {
      active = false;
    };
  }, [quranRetryNonce]);

  const currentSurah = useMemo(
    () => quran?.bundle.surahs.find((s) => s.number === surahNumber) ?? null,
    [quran, surahNumber],
  );

  // Verify surah SHA-256 before displaying
  useEffect(() => {
    let active = true;
    if (!quran || !currentSurah) return;
    setSurahVerified(null);
    verifySurahIntegrity(currentSurah, quran.manifest)
      .then((ok) => {
        if (active) setSurahVerified(ok);
      })
      .catch(() => {
        if (active) setSurahVerified(false);
      });
    return () => {
      active = false;
    };
  }, [quran, currentSurah]);

  // Fetch active tafsir source + Ibn Kathir silently for documented Asbab al-Nuzul check
  useEffect(() => {
    let active = true;
    setLoadingTafsir(true);
    setTafsirError(null);
    setTafsirData(null);

    fetchSurahTafsir(sourceSlug, surahNumber, currentSurah?.numberOfAyahs)
      .then((loaded) => {
        if (!active) return;
        setTafsirData(loaded);
        if (sourceSlug === 'ar-tafsir-ibn-kathir') {
          setIbnKathirData(loaded);
        }
      })
      .catch((err) => {
        if (!active) return;
        setTafsirError(
          err instanceof Error
            ? err.message
            : 'التفسير غير متوفر حاليًا بسبب تعذر الاتصال بالمصدر.',
        );
      })
      .finally(() => {
        if (active) setLoadingTafsir(false);
      });

    if (sourceSlug !== 'ar-tafsir-ibn-kathir') {
      fetchSurahTafsir('ar-tafsir-ibn-kathir', surahNumber, currentSurah?.numberOfAyahs)
        .then((loaded) => {
          if (active) setIbnKathirData(loaded);
        })
        .catch(() => {
          if (active) setIbnKathirData(null);
        });
    }

    return () => {
      active = false;
    };
  }, [sourceSlug, surahNumber, currentSurah?.numberOfAyahs, retryTick]);

  // Persist last reading position locally
  useEffect(() => {
    const pos: LastReadPosition = { surahNumber, ayahNumber: selectedAyah, sourceSlug };
    setLastRead(pos);
    try {
      localStorage.setItem(LAST_READ_KEY, JSON.stringify(pos));
    } catch {
      // ignore storage errors
    }
  }, [surahNumber, selectedAyah, sourceSlug]);

  // Load user's saved tafsir favorites from Firestore (or localStorage for guests)
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setFavorites(readGuestTafsirFavorites());
      return;
    }
    let active = true;
    const q = query(
      collection(db, 'tafsir_favorites'),
      where('ownerId', '==', user.uid),
      limit(50),
    );
    getDocs(q)
      .then((snap) => {
        if (!active) return;
        const items: TafsirFavoriteRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            surahNumber: Number(data.surahNumber),
            ayahNumber: Number(data.ayahNumber),
            surahName: String(data.surahName ?? ''),
            sourceSlug: String(data.sourceSlug ?? ''),
            sourceName: String(data.sourceName ?? ''),
            excerpt: String(data.excerpt ?? ''),
            createdAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : 0,
          };
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setFavorites(items);
      })
      .catch(() => {
        // Silently leave empty if offline; mutations surface errors explicitly
      });
    return () => {
      active = false;
    };
  }, [user]);

  const activeSource = useMemo(
    () => getTafsirSourceMeta(sourceSlug) ?? TAFSIR_SOURCES[0],
    [sourceSlug],
  );

  // Filter ayahs by search query (matches Quran text or loaded Tafsir text)
  const filteredAyahs = useMemo(() => {
    if (!currentSurah) return [];
    const qNorm = normalizeArabicSearch(searchText);
    if (!qNorm) return currentSurah.ayahs;
    return currentSurah.ayahs.filter((a) => {
      if (String(a.number) === qNorm) return true;
      if (normalizeArabicSearch(a.text).includes(qNorm)) return true;
      const t = tafsirData?.entries[a.number];
      if (t && normalizeArabicSearch(t).includes(qNorm)) return true;
      return false;
    });
  }, [currentSurah, searchText, tafsirData]);

  // Handle quick surah:ayah jump (e.g. "2:255" or surah name)
  const handleJumpSearch = () => {
    if (!quran) return;
    const raw = normalizeArabicSearch(searchText);
    if (!raw) return;
    const refMatch = raw.match(/^(\d{1,3})\s*[:\-]\s*(\d{1,3})$/);
    if (refMatch) {
      const sNum = Number(refMatch[1]);
      const aNum = Number(refMatch[2]);
      const target = quran.bundle.surahs.find((s) => s.number === sNum);
      if (target) {
        setSurahNumber(sNum);
        setSelectedAyah(Math.max(1, Math.min(target.numberOfAyahs, aNum)));
        setSearchText('');
      }
      return;
    }
    const foundSurah = quran.bundle.surahs.find((s) =>
      normalizeArabicSearch(s.name).includes(raw),
    );
    if (foundSurah && filteredAyahs.length === 0) {
      setSurahNumber(foundSurah.number);
      setSelectedAyah(1);
      setSearchText('');
    }
  };

  const activeAyahObj = useMemo(
    () => currentSurah?.ayahs.find((a) => a.number === selectedAyah) ?? currentSurah?.ayahs[0] ?? null,
    [currentSurah, selectedAyah],
  );

  const activeTafsirText = activeAyahObj ? tafsirData?.entries[activeAyahObj.number] : undefined;
  const isTafsirMirrorOnly = useMemo(() => {
    if (!activeAyahObj || !activeTafsirText) return false;
    const normTafsir = normalizeArabicSearch(activeTafsirText).replace(/[«»"'()[\]{}.،؛:!؟]/g, '').trim();
    const normAyah = normalizeArabicSearch(activeAyahObj.text).replace(/[«»"'()[\]{}.،؛:!؟]/g, '').trim();
    return Boolean(normTafsir && normAyah && normTafsir === normAyah);
  }, [activeAyahObj, activeTafsirText]);
  const ibnKathirForAyah = activeAyahObj ? ibnKathirData?.entries[activeAyahObj.number] : undefined;
  const mentionsAsbab = hasDocumentedAsbabMention(ibnKathirForAyah);

  const existingFavorite = useMemo(
    () =>
      favorites.find(
        (f) =>
          f.surahNumber === surahNumber &&
          f.ayahNumber === (activeAyahObj?.number ?? selectedAyah) &&
          f.sourceSlug === sourceSlug,
      ) ?? null,
    [favorites, surahNumber, activeAyahObj, selectedAyah, sourceSlug],
  );

  const handleToggleFavorite = async () => {
    if (!activeAyahObj || !currentSurah) return;
    if (!user || !user.emailVerified) {
      setFavMsg(null);
      if (existingFavorite) {
        const next = favorites.filter((f) => f.id !== existingFavorite.id);
        setFavorites(next);
        writeGuestTafsirFavorites(next);
        setFavMsg({ type: 'ok', text: 'تمت إزالة الآية من المفضلة المحلية.' });
      } else {
        const excerpt = (activeTafsirText ?? activeAyahObj.text).slice(0, 220);
        const localRec: TafsirFavoriteRecord = {
          id: `local_${currentSurah.number}_${activeAyahObj.number}_${activeSource.slug}`,
          surahNumber: currentSurah.number,
          ayahNumber: activeAyahObj.number,
          surahName: currentSurah.name,
          sourceSlug: activeSource.slug,
          sourceName: activeSource.nameAr,
          excerpt,
          createdAtMs: Date.now(),
        };
        const next = [localRec, ...favorites];
        setFavorites(next);
        writeGuestTafsirFavorites(next);
        setFavMsg({
          type: 'ok',
          text: user
            ? 'تم الحفظ محليًا. وثّق بريدك الإلكتروني لمزامنة المفضلة عبر الأجهزة.'
            : 'تم الحفظ محليًا على جهازك. سجّل الدخول للمزامنة عبر الأجهزة.',
        });
      }
      return;
    }

    setSavingFav(true);
    setFavMsg(null);
    try {
      if (existingFavorite) {
        await deleteDoc(doc(db, 'tafsir_favorites', existingFavorite.id));
        setFavorites((prev) => prev.filter((f) => f.id !== existingFavorite.id));
        setFavMsg({ type: 'ok', text: 'تمت إزالة الآية من المفضلة.' });
      } else {
        const excerpt = (activeTafsirText ?? activeAyahObj.text).slice(0, 220);
        const created = await addDoc(collection(db, 'tafsir_favorites'), {
          ownerId: user.uid,
          surahNumber: currentSurah.number,
          ayahNumber: activeAyahObj.number,
          surahName: currentSurah.name,
          sourceSlug: activeSource.slug,
          sourceName: activeSource.nameAr,
          excerpt,
          createdAt: serverTimestamp(),
        });
        setFavorites((prev) => [
          {
            id: created.id,
            surahNumber: currentSurah.number,
            ayahNumber: activeAyahObj.number,
            surahName: currentSurah.name,
            sourceSlug: activeSource.slug,
            sourceName: activeSource.nameAr,
            excerpt,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        setFavMsg({ type: 'ok', text: 'تم حفظ الآية ومصدر تفسيرها في المفضلة.' });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tafsir_favorites');
    } finally {
      setSavingFav(false);
    }
  };

  const handleRemoveFavorite = async (id: string) => {
    if (!user || !user.emailVerified || id.startsWith('local_')) {
      const next = favorites.filter((f) => f.id !== id);
      setFavorites(next);
      writeGuestTafsirFavorites(next);
      return;
    }
    try {
      await deleteDoc(doc(db, 'tafsir_favorites', id));
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `tafsir_favorites/${id}`);
    }
  };

  if (quranError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="rounded-xl border border-red-300 bg-red-50 p-8 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-editorial text-2xl font-bold leading-[1.5]">تعذر عرض النص القرآني</h1>
              <p className="mt-2 text-sm leading-7">{quranError}</p>
              <button
                type="button"
                onClick={() => {
                  resetVerifiedQuranCache();
                  setQuranError(null);
                  setQuranRetryNonce((n) => n + 1);
                }}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!quran || !currentSurah || !activeAyahObj) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#5A635E] dark:text-[#9BA8A1]">
        جاري تحميل النص القرآني المعتمد والتحقق من بصمة SHA-256...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6 dark:border-[#28332F]">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
            تفسير القرآن الكريم · مصادر موثوقة ومرخصة · بدون استخدام الذكاء الاصطناعي للتفسير
          </p>
          <h1 className="mt-1.5 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            {currentSurah.name} — الآية {activeAyahObj.number}
          </h1>
          <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
            تُعرض الآيات من نص Tanzil v{quran.manifest.version} الموثّق ببصمة SHA-256، وتُجلب التفاسير مباشرة من كتب العلماء الموثقة مع ذكر اسم الكتاب والمؤلف والمصدر بجانب كل مادة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFavorites((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3.5 text-xs font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
          >
            <Bookmark className="h-4 w-4 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
            <span>المفضلة ({favorites.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenMemorize(currentSurah.number, activeAyahObj.number)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>افتح في قسم الحفظ</span>
          </button>
        </div>
      </div>

      {/* Resume & Verification strip */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DA] bg-white px-5 py-3 text-xs dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex flex-wrap items-center gap-2 text-[#4C5550] dark:text-[#A3B0A9]">
          <History className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
          {lastRead ? (
            <span>
              آخر موضع قراءة محفوظ محليًا: السورة <span className="tabular-nums font-medium">{lastRead.surahNumber}</span> · الآية{' '}
              <span className="tabular-nums font-medium">{lastRead.ayahNumber}</span>
            </span>
          ) : (
            <span>تُحفظ آخر قراءة تلقائيًا لمتابعة التصفح من نفس الموضع.</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 font-medium">
          {surahVerified === true ? (
            <span className="inline-flex items-center gap-1 text-[#1B5E4A] dark:text-[#4DA88A]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>مطابقة بصمة السورة سليمة</span>
            </span>
          ) : surahVerified === false ? (
            <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>فشل التحقق — عرض الآية موقوف</span>
            </span>
          ) : (
            <span className="text-[#5A635E] dark:text-[#9BA8A1]">جاري التحقق من السورة...</span>
          )}
        </div>
      </div>

      {/* Favorites Drawer */}
      {showFavorites && (
        <section className="mt-4 rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E2DA] dark:border-[#28332F]">
            <h2 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
              الآيات والتفاسير المحفوظة في المفضلة
            </h2>
            {!user && (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="text-xs font-medium text-[#1B5E4A] underline cursor-pointer dark:text-[#4DA88A]"
              >
                تسجيل الدخول للمزامنة
              </button>
            )}
          </div>
          {favorites.length === 0 ? (
            <p className="mt-3 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">
              {user
                ? 'لم تحفظ أي آية أو تفسير في المفضلة بعد.'
                : 'لم تحفظ أي آية محليًا بعد. يمكنك الحفظ الآن على هذا الجهاز أو تسجيل الدخول للمزامنة.'}
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#EAE7DF] p-3.5 dark:border-[#25302C]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSurahNumber(fav.surahNumber);
                      setSelectedAyah(fav.ayahNumber);
                      if (getTafsirSourceMeta(fav.sourceSlug)) setSourceSlug(fav.sourceSlug);
                      setShowFavorites(false);
                    }}
                    className="text-right cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                      {fav.surahName} — الآية {fav.ayahNumber}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9C7A3C] dark:text-[#C5A059]">{fav.sourceName}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-[#5A635E] dark:text-[#9BA8A1]">{fav.excerpt}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveFavorite(fav.id)}
                    aria-label="إزالة من المفضلة"
                    className="p-1.5 text-[#6B746F] hover:text-red-600 cursor-pointer dark:text-[#86948C]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Surah Picker & Search Toolbar */}
      <section className="mt-5 grid gap-4 rounded-xl border border-[#E5E2DA] bg-white p-5 sm:grid-cols-12 dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
            اختر السورة (جميع السور 1–114)
          </label>
          <select
            value={surahNumber}
            onChange={(e) => {
              setSurahNumber(Number(e.target.value));
              setSelectedAyah(1);
              setSearchText('');
              setFavMsg(null);
            }}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-white px-3 text-sm dark:border-[#2E3B36] dark:bg-[#18201D]"
          >
            {quran.bundle.surahs.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.name} ({formatAyahCount(s.numberOfAyahs)})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">رقم الآية</label>
          <input
            type="number"
            min={1}
            max={currentSurah.numberOfAyahs}
            value={selectedAyah}
            onChange={(e) =>
              setSelectedAyah(Math.max(1, Math.min(currentSurah.numberOfAyahs, Number(e.target.value) || 1)))
            }
            className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
          />
        </div>

        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
            بحث بكلمة/موضوع داخل السورة أو انتقال مباشر (مثال: 2:255)
          </label>
          <div className="mt-1.5 flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B746F] dark:text-[#86948C]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJumpSearch();
                }}
                placeholder="ابحث عن كلمة أو موضوع أو اكتب 2:255"
                className="h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent ps-9 pe-3 text-sm dark:border-[#2E3B36]"
              />
            </div>
            <button
              type="button"
              onClick={handleJumpSearch}
              className="h-10 rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
            >
              انتقال
            </button>
          </div>
        </div>
      </section>

      {/* Main Two-Column Reader */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Ayah List Sidebar */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-4 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-center justify-between border-b border-[#E5E2DA] pb-3 dark:border-[#28332F]">
              <h2 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">آيات السورة</h2>
              <span className="text-xs text-[#6B746F] tabular-nums dark:text-[#86948C]">
                {filteredAyahs.length} / {currentSurah.numberOfAyahs}
              </span>
            </div>

            {surahVerified === true ? (
              <div className="mt-3 max-h-[560px] space-y-1.5 overflow-y-auto pl-1">
                {filteredAyahs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                    لا توجد نتائج مطابقة داخل هذه السورة. جرّب كتابة رقم سورة وآية مثل 2:255.
                  </p>
                ) : (
                  filteredAyahs.map((ayah) => {
                    const active = ayah.number === activeAyahObj.number;
                    return (
                      <button
                        key={ayah.number}
                        type="button"
                        onClick={() => {
                          setSelectedAyah(ayah.number);
                          setFavMsg(null);
                        }}
                        className={`w-full rounded-lg border px-3 py-2.5 text-right transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1E2421] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#EDF1EE]'
                            : 'border-transparent hover:bg-[#F7F6F2] text-[#3E4742] dark:text-[#CBD4CE] dark:hover:bg-[#1F2925]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B746F] dark:text-[#86948C]">
                          <span className="font-mono tabular-nums">آية {ayah.number}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 font-editorial text-lg leading-relaxed">
                          {ayah.text}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                {surahVerified === false ? 'أُوقف العرض لفشل التحقق الرقمي.' : 'جاري التحقق من سلامة السورة...'}
              </p>
            )}
          </div>
        </aside>

        {/* Active Ayah + Tafsir Content */}
        <section className="space-y-5 lg:col-span-8">
          {/* Verified Quran Ayah Display */}
          {surahVerified === true && (
            <article className="rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE7DF] pb-3 text-xs text-[#6B746F] dark:border-[#25302C] dark:text-[#86948C]">
                <span>
                  {currentSurah.name} · الآية {activeAyahObj.number} · {formatRevelationTypeAr(currentSurah.revelationType)} · رواية حفص عن عاصم
                </span>
                <button
                  type="button"
                  disabled={savingFav}
                  onClick={handleToggleFavorite}
                  className="inline-flex items-center gap-1.5 font-medium text-[#1B5E4A] cursor-pointer hover:underline disabled:opacity-60 dark:text-[#4DA88A]"
                >
                  {existingFavorite ? (
                    <>
                      <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                      <span>محفوظة في المفضلة</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                      <span>حفظ في المفضلة</span>
                    </>
                  )}
                </button>
              </div>

              {currentSurah.bismillah && activeAyahObj.number === 1 && (
                <p className="mt-5 text-center font-editorial text-2xl text-[#1E2421] dark:text-[#EDF1EE]">
                  {currentSurah.bismillah}
                </p>
              )}

              <p
                className="mt-5 font-quran text-2xl leading-[2.35] text-[#1E2421] sm:text-3xl dark:text-[#EDF1EE]"
                dir="rtl"
              >
                {activeAyahObj.text}{' '}
                <span className="font-sans text-base text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
                  ﴿{activeAyahObj.number}﴾
                </span>
              </p>

              {favMsg && (
                <p
                  className={`mt-4 rounded-lg border px-4 py-2.5 text-xs ${
                    favMsg.type === 'ok'
                      ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
                      : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
                  }`}
                >
                  {favMsg.text}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE7DF] pt-4 dark:border-[#25302C]">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={activeAyahObj.number <= 1}
                    onClick={() => setSelectedAyah((n) => Math.max(1, n - 1))}
                    className="min-h-[36px] rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer disabled:opacity-40 dark:border-[#2E3B36]"
                  >
                    الآية السابقة
                  </button>
                  <button
                    type="button"
                    disabled={activeAyahObj.number >= currentSurah.numberOfAyahs}
                    onClick={() => setSelectedAyah((n) => Math.min(currentSurah.numberOfAyahs, n + 1))}
                    className="min-h-[36px] rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer disabled:opacity-40 dark:border-[#2E3B36]"
                  >
                    الآية التالية
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenMemorize(currentSurah.number, activeAyahObj.number)}
                  className="text-xs font-medium text-[#1B5E4A] underline underline-offset-4 cursor-pointer dark:text-[#4DA88A]"
                >
                  انتقل لحفظ هذه الآية وتكرار تلاوتها
                </button>
              </div>
            </article>
          )}

          {/* Tafsir Source Tabs */}
          <div className="flex flex-wrap gap-2">
            {TAFSIR_SOURCES.map((src) => {
              const active = src.slug === sourceSlug;
              return (
                <button
                  key={src.slug}
                  type="button"
                  onClick={() => setSourceSlug(src.slug)}
                  className={`min-h-[40px] rounded-lg border px-4 text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white dark:border-[#4DA88A] dark:bg-[#2F7D63]'
                      : 'border-[#D4CFC3] bg-white text-[#3E4742] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]'
                  }`}
                >
                  {src.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Active Tafsir Card */}
          <article className="rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="border-b border-[#E5E2DA] pb-4 dark:border-[#28332F]">
              <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">
                {activeSource.categoryLabelAr}
              </p>
              <h2 className="mt-1 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                {activeSource.nameAr}
              </h2>
              <p className="mt-1 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                المؤلف / الإشراف: {activeSource.authorAr}
              </p>
            </div>

            <div className="mt-5">
              {loadingTafsir ? (
                <p className="py-6 text-sm text-[#5A635E] dark:text-[#9BA8A1]">
                  جاري جلب نص {activeSource.nameAr} من المصدر الموثوق...
                </p>
              ) : tafsirError ? (
                <div className="rounded-lg border border-[#B45309]/30 bg-[#FEF6EE] p-4 text-sm text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]">
                  <p className="font-semibold">التفسير غير متوفر حاليًا</p>
                  <p className="mt-1 text-xs leading-6">
                    {tafsirError} — تلتزم المنصة بعدم اختراع أو توليد تفسير بديل بالذكاء الاصطناعي.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRetryTick((n) => n + 1)}
                    className="mt-3 rounded-lg border border-[#B45309]/40 bg-white px-3 py-1.5 text-xs font-medium text-[#854D0E] cursor-pointer dark:bg-[#1C1610] dark:text-[#FCD34D]"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              ) : activeTafsirText ? (
                <div className="space-y-4">
                  <p className="whitespace-pre-line text-base leading-[2] text-[#2B332F] dark:text-[#DFE6E2]">
                    {activeTafsirText}
                  </p>
                  {isTafsirMirrorOnly && (
                    <div className="rounded-lg border border-[#E7DCC4] bg-[#FAF7F2] p-4 text-xs leading-6 text-[#5A4B32] dark:border-[#3A3222] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
                      <p>
                        يقتصر هذا المصدر ({activeSource.nameAr}) على إيراد نص الآية هنا دون شرح تفصيلي مستقل. لا تُضيف
                        المنصة أو تولّد تفسيرًا غير وارد في المصدر؛ يمكنك الاطلاع على شرحها من مصدر آخر موثق:
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {TAFSIR_SOURCES.filter((s) => s.slug !== activeSource.slug).map((s) => (
                          <button
                            key={s.slug}
                            type="button"
                            onClick={() => setSourceSlug(s.slug)}
                            className="rounded-lg border border-[#D4CFC3] bg-white px-3 py-1 text-[11px] font-medium text-[#1B5E4A] cursor-pointer hover:border-[#1B5E4A] dark:border-[#2E3B36] dark:bg-[#141A18] dark:text-[#7ED3B6]"
                          >
                            {s.shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 text-sm text-[#5A635E] dark:border-[#28332F] dark:bg-[#111614] dark:text-[#9BA8A1]">
                  التفسير غير متوفر حاليًا لهذه الآية في هذا المصدر. لا يتم اختراع أي نص بديل.
                </p>
              )}
            </div>

            {/* Source Attribution & Scholarly Integrity Footer */}
            <div className="mt-6 space-y-2 border-t border-[#E5E2DA] pt-4 text-xs text-[#6B746F] dark:border-[#28332F] dark:text-[#86948C]">
              <p className="leading-6">
                يُعرض التفسير من مصدره الأصلي منسوبًا إلى مؤلفه دون تعديل أو تلخيص بالذكاء الاصطناعي. وعند وجود خلاف
                معتبر بين العلماء في التفسير أو الأحكام الفقهية، يُنقل كل قول لصاحبه ولا يُعرض موضع الخلاف على أنه إجماع.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{activeSource.licenseNote}</span>
                <a
                  href={activeSource.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]"
                >
                  <span>المصدر الأصلي</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </article>

          {/* Asbab al-Nuzul Transparent Notice Card */}
          <article className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                  أسباب النزول (بضوابط التثبت وعدم الاختراع)
                </h3>
                {mentionsAsbab ? (
                  <>
                    <p className="text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                      يشتمل نص <strong>تفسير ابن كثير</strong> لهذه الآية على ذكر رواية تتعلق بسبب النزول أو سياقه.
                      راجع النص الكامل مباشرة من مصدره مع أسانيده ومناقشة العلماء له.
                    </p>
                    {sourceSlug !== 'ar-tafsir-ibn-kathir' && (
                      <button
                        type="button"
                        onClick={() => setSourceSlug('ar-tafsir-ibn-kathir')}
                        className="text-xs font-medium text-[#1B5E4A] underline underline-offset-4 cursor-pointer dark:text-[#4DA88A]"
                      >
                        فتح تفسير ابن كثير لهذه الآية
                      </button>
                    )}
                  </>
                ) : (
                  <p className="text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                    لا يتوفر حاليًا سجل مستقل ومفهرس لسبب النزول خاص بهذه الآية داخل المنصة (وليست كل آيات القرآن لها سبب نزول خاص).
                    حفاظًا على الأمانة العلمية لا تُختلق روايات أسباب النزول ولا تُولَّد بالذكاء الاصطناعي.
                  </p>
                )}
              </div>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
