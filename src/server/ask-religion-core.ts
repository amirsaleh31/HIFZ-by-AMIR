import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractCanonicalYouTubeUrl,
  getOfficialSiteByUrl,
  isAllowedOfficialUrl,
  matchTrustedYouTubeChannel,
  TRUSTED_OFFICIAL_DOMAINS,
} from '../data/trustedIslamicSources.js';

export interface AskReligionRequestInput {
  method?: string;
  body?: unknown;
  clientIp?: string;
}

export interface AskReligionResponseOutput {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

interface ServerQuranSurah {
  number: number;
  name: string;
  ayahs: Array<{ number: number; text: string }>;
}

interface ServerQuranCache {
  sourceLabel: string;
  surahs: Map<number, ServerQuranSurah>;
}

export interface AskInteractionResult {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{
        type?: string;
        url?: string;
        title?: string;
      }>;
    }>;
  }>;
}

export interface AskReligionDeps {
  createInteraction?: (params: {
    question: string;
    localHint: string;
    personalHint: string;
    timeoutMs: number;
  }) => Promise<AskInteractionResult>;
  verifyYouTubeUrl?: (rawUrl: string) => Promise<{
    videoId: string;
    title: string;
    channelName: string;
    scholarLabel?: string;
    url: string;
    verifiedByOEmbed: boolean;
  } | null>;
  isConfigured?: () => boolean;
}

export const ASK_GEMINI_TIMEOUT_MS = 14_000;
export const ASK_CIRCUIT_COOLDOWN_MS = 5 * 60_000;
const ASK_RATE_LIMIT = 10;
const ASK_RATE_WINDOW_MS = 60_000;
const ASK_CACHE_TTL_MS = 15 * 60_000;

let cachedServerQuran: ServerQuranCache | null = null;
let askCircuitOpenUntil = 0;
let askDedicatedAi: GoogleGenAI | null = null;

const askRateMap = new Map<string, number[]>();
const askResponseCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

export function resetAskServerStateForTests(): void {
  askCircuitOpenUntil = 0;
  askRateMap.clear();
  askResponseCache.clear();
}

export function getVerifiedServerQuran(): ServerQuranCache | null {
  if (cachedServerQuran) return cachedServerQuran;
  try {
    const manifestPath = path.resolve(process.cwd(), 'public/quran/quran-manifest.json');
    const bundlePath = path.resolve(process.cwd(), 'public/quran/quran-uthmani.json');
    if (!fs.existsSync(manifestPath) || !fs.existsSync(bundlePath)) return null;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const rawBundle = fs.readFileSync(bundlePath);
    const bundleSha = crypto.createHash('sha256').update(rawBundle).digest('hex');
    if (bundleSha !== manifest.bundleSha256) return null;
    const bundle = JSON.parse(rawBundle.toString('utf8')) as { surahs: ServerQuranSurah[] };
    const surahs = new Map<number, ServerQuranSurah>();
    for (const s of bundle.surahs) surahs.set(s.number, s);
    cachedServerQuran = {
      sourceLabel: `${manifest.sourceName} v${manifest.version} (${manifest.narration})`,
      surahs,
    };
    return cachedServerQuran;
  } catch {
    return null;
  }
}

function checkAskRateLimit(ip: string): boolean {
  const now = Date.now();
  const list = (askRateMap.get(ip) ?? []).filter((t) => now - t < ASK_RATE_WINDOW_MS);
  if (list.length >= ASK_RATE_LIMIT) {
    askRateMap.set(ip, list);
    return false;
  }
  list.push(now);
  askRateMap.set(ip, list);
  if (askRateMap.size > 500) {
    for (const [k, v] of askRateMap) {
      if (v.every((t) => now - t >= ASK_RATE_WINDOW_MS)) askRateMap.delete(k);
    }
  }
  return true;
}

/**
 * Dedicated Gemini client for «اسأل عن دينك» with SDK internal retries disabled (`attempts: 1`)
 * and explicit 14s timeout so HTTP 429 fails fast instead of waiting ~32s.
 */
function getAskAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (!askDedicatedAi) {
    askDedicatedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: ASK_GEMINI_TIMEOUT_MS,
        retryOptions: { attempts: 1 },
      },
    });
  }
  return askDedicatedAi;
}

function withHardTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('ASK_GEMINI_TIMEOUT');
      err.name = 'AbortError';
      reject(err);
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function normalizeUrlForCompare(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    const protocol = 'https:';
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = u.pathname.replace(/\/+$/, '') || '/';
    return `${protocol}//${host}${pathname}${u.search}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function isCacheableAskPayload(payload: { confidence?: string; sources?: unknown[] }): boolean {
  return payload.confidence === 'grounded_external' && Array.isArray(payload.sources) && payload.sources.length > 0;
}

async function verifyYouTubeVideoViaOEmbed(rawUrl: string): Promise<{
  videoId: string;
  title: string;
  channelName: string;
  scholarLabel?: string;
  url: string;
  verifiedByOEmbed: boolean;
} | null> {
  const canon = extractCanonicalYouTubeUrl(rawUrl);
  if (!canon) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canon.url)}&format=json`;
    const res = await fetch(oembedUrl, { signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string };
    const title = typeof data.title === 'string' ? data.title.trim() : '';
    const authorName = typeof data.author_name === 'string' ? data.author_name.trim() : '';
    if (!title || !authorName) return null;
    const trusted = matchTrustedYouTubeChannel(authorName);
    if (!trusted) return null;
    return {
      videoId: canon.videoId,
      title,
      channelName: authorName,
      scholarLabel: trusted.noteAr,
      url: canon.url,
      verifiedByOEmbed: true,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const ASK_RELIGION_SYSTEM_INSTRUCTION = `أنت باحث تعليمي منضبط لمنصة HIFZ by AMIR – حِفْظ بواسطة أمير داخل قسم «اسأل عن دينك».
مهمتك: البحث في المصادر الإسلامية الرسمية الموثوقة فقط (${TRUSTED_OFFICIAL_DOMAINS.join(', ')}) وفتح الصفحات الأصلية عبر أداة url_context للتحقق من المحتوى قبل الإجابة.

قواعد شرعية وعلمية صارمة لا يجوز مخالفتها أبدًا:
1. ممنوع اختراع آية قرآنية أو حديث أو فتوى أو رابط أو رقم حديث أو اسم فيديو.
2. لا تكتب نص الآيات القرآنية داخل حقول الإجابة؛ اكتفِ بذكر إحداثياتها فقط في مصفوفة quranRefs على هيئة { "surah": <1..114>, "ayah": <number> } ليحقنها الخادم حرفيًا من نسخة Tanzil الموثقة.
3. كل حديث تذكره يجب أن يكون من مصدر موثق قمت بفتحه والتحقق منه، مع ذكر: bookName (اسم الكتاب)، hadithNumber (الرقم إن وُجد)، text (النص الأصلي دون تغيير)، grade (درجة الحديث كما وردت في المصدر فقط)، gradeSource (مصدر الحكم إن وُجد). إذا لم يتوفر حكم فاجعل grade فارغًا.
4. ميّز بوضوح بين الإجماع والخلاف الفقهي المعتبر والرأي الشخصي في حقل fiqhNote وscholarViews.
5. إذا لم تجد دليلًا موثوقًا كافيًا بعد البحث، اجعل confidence = "insufficient" وصرّح بعدم القدرة على التحقق.
6. في الأسئلة الشخصية المعقدة (طلاق، ميراث، نزاع، عقود مالية خاصة، إلخ) اجعل confidence = "personal_referral" ووجّه السائل إلى دار الإفتاء أو عالم مؤهل.
7. لا تُعرض الإسرائيليات أو الروايات الضعيفة على أنها حقائق ثابتة.
8. استخدم لغة عربية فصيحة بسيطة وواضحة يفهمها الكبار والصغار.
9. لا تذكر أي فيديو YouTube إلا إذا ظهر فعلًا ضمن نتائج البحث الحالية وكان من قناة رسمية موثوقة (دار الإفتاء المصرية، الأزهر الشريف، اللجنة الدائمة، ابن باز، ابن عثيمين، الدرر السنية، إسلام ويب، مجمع الملك فهد، عثمان الخميس، أيمن سويد).
10. أخرج ردك في صورة كائن JSON صالح فقط (دون أي كلام خارجه) بهذا الشكل الدقيق:
{
  "confidence": "grounded_external" | "insufficient" | "personal_referral",
  "shortAnswer": "إجابة مختصرة واضحة",
  "simpleExplanation": "شرح مبسط منظم",
  "fiqhNote": "بيان الإجماع أو الخلاف الفقهي إن وُجد (أو نص فارغ)",
  "quranRefs": [{ "surah": 2, "ayah": 255 }],
  "hadithEvidence": [{ "bookName": "", "hadithNumber": "", "text": "", "grade": "", "gradeSource": "" }],
  "scholarViews": ["قول منسوب لمصدره بوضوح"],
  "sources": [{ "title": "عنوان المقال/الفتوى", "url": "https://...", "siteName": "اسم الجهة", "note": "" }],
  "youtubeUrls": ["https://www.youtube.com/watch?v=..."]
}`;

function parseStructuredJsonReply(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : cleaned;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const JSON_CONTENT_HEADER = { 'Content-Type': 'application/json; charset=utf-8' };

/**
 * Framework-free handler shared between Express (`server.ts`) and Vercel Serverless (`api/ask-religion.ts`).
 * Never starts a server, never imports Express/Vite/dotenv, and never touches `/api/assistant`.
 */
export async function handleAskReligionRequest(
  input: AskReligionRequestInput,
  deps?: AskReligionDeps,
): Promise<AskReligionResponseOutput> {
  const method = (input.method || 'POST').toUpperCase();
  if (method !== 'POST') {
    return {
      status: 405,
      headers: { ...JSON_CONTENT_HEADER, Allow: 'POST' },
      body: {
        error: 'طريقة الطلب غير مدعومة؛ يُقبل طلب POST فقط.',
        code: 'method_not_allowed',
      },
    };
  }

  const ai = deps?.createInteraction ? null : getAskAiClient();
  const configured = deps?.isConfigured ? deps.isConfigured() : Boolean(deps?.createInteraction || ai);
  if (!configured) {
    return {
      status: 503,
      headers: { ...JSON_CONTENT_HEADER },
      body: {
        error: 'البحث الخارجي غير مهيأ حاليًا على الخادم؛ تم عرض نتائج المكتبة الموثقة وروابط الجهات الرسمية.',
        code: 'not_configured',
      },
    };
  }

  // Circuit breaker: fail fast after HTTP 429 so users never wait ~32s on exhausted quota
  const now = Date.now();
  if (now < askCircuitOpenUntil) {
    const retryAfterSeconds = Math.max(1, Math.ceil((askCircuitOpenUntil - now) / 1000));
    return {
      status: 429,
      headers: { ...JSON_CONTENT_HEADER, 'Retry-After': String(retryAfterSeconds) },
      body: {
        error:
          'خدمة البحث الخارجي غير متاحة مؤقتًا بسبب تجاوز الحصة المجانية؛ تم عرض الأدلة المحلية الموثقة المرتبطة بسؤالك فقط.',
        code: 'rate_limited_circuit_open',
        retryAfterSeconds,
      },
    };
  }

  const clientIp = (input.clientIp || 'anon').trim() || 'anon';
  if (!checkAskRateLimit(clientIp)) {
    return {
      status: 429,
      headers: { ...JSON_CONTENT_HEADER, 'Retry-After': '60' },
      body: {
        error: 'تم بلوغ الحد المؤقت للأسئلة في الدقيقة الواحدة؛ يرجى الانتظار قليلًا ثم إعادة المحاولة.',
        code: 'client_rate_limited',
        retryAfterSeconds: 60,
      },
    };
  }

  const body = input.body && typeof input.body === 'object' ? (input.body as Record<string, unknown>) : {};
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const isPersonalComplex = Boolean(body.isPersonalComplex);
  const localVerses: Array<{ surahNumber: number; ayahNumber: number }> = Array.isArray(body.localVerses)
    ? body.localVerses
        .filter((v: unknown): v is { surahNumber: number; ayahNumber: number } =>
          Boolean(
            v &&
              typeof v === 'object' &&
              Number.isInteger((v as { surahNumber?: unknown }).surahNumber) &&
              Number.isInteger((v as { ayahNumber?: unknown }).ayahNumber),
          ),
        )
        .slice(0, 4)
    : [];

  if (!question || question.length < 3 || question.length > 600) {
    return {
      status: 400,
      headers: { ...JSON_CONTENT_HEADER },
      body: {
        error: 'يرجى كتابة سؤال واضح لا يقل عن 3 أحرف ولا يتجاوز 600 حرف.',
        code: 'invalid_question',
      },
    };
  }

  const cacheKey = `${isPersonalComplex ? 'p:' : 'g:'}${question.toLowerCase()}`;
  const cached = askResponseCache.get(cacheKey);
  if (cached) {
    if (
      cached.expiresAt > Date.now() &&
      isCacheableAskPayload(cached.payload as { confidence?: string; sources?: unknown[] })
    ) {
      return {
        status: 200,
        headers: { ...JSON_CONTENT_HEADER },
        body: cached.payload,
      };
    }
    askResponseCache.delete(cacheKey);
  }

  try {
    const localHint = localVerses.length
      ? `\nمراجع قرآنية عُثر عليها محليًا: ${localVerses.map((v) => `${v.surahNumber}:${v.ayahNumber}`).join('، ')}.`
      : '';
    const personalHint = isPersonalComplex
      ? '\nتنبيه: السؤال يبدو شخصيًا أو فقهيًا دقيقًا؛ اجعل confidence = "personal_referral" ووجّه السائل إلى جهة إفتاء رسمية.'
      : '';

    const interactionPromise: Promise<AskInteractionResult> = deps?.createInteraction
      ? deps.createInteraction({
          question,
          localHint,
          personalHint,
          timeoutMs: ASK_GEMINI_TIMEOUT_MS,
        })
      : (ai!.interactions.create(
          {
            model: 'gemini-helium',
            input: `ابحث في المصادر الإسلامية الرسمية فقط وافتح الصفحات الأصلية للتحقق قبل الإجابة.\nسؤال المستخدم: ${question}${localHint}${personalHint}`,
            system_instruction: ASK_RELIGION_SYSTEM_INSTRUCTION,
            tools: [{ type: 'google_search' }, { type: 'url_context' }],
            store: false,
          },
          {
            timeout: ASK_GEMINI_TIMEOUT_MS,
            maxRetries: 0,
          },
        ) as Promise<AskInteractionResult>);

    const interaction = await withHardTimeout(interactionPromise, ASK_GEMINI_TIMEOUT_MS);

    // Collect grounded URLs returned directly by Search/URL Context citations
    const groundedUrlMap = new Map<string, string>();
    const groundedNormSet = new Set<string>();
    const candidateYouTubeUrls = new Set<string>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                if (isAllowedOfficialUrl(ann.url)) {
                  groundedUrlMap.set(ann.url, ann.title || '');
                  groundedNormSet.add(normalizeUrlForCompare(ann.url));
                } else if (extractCanonicalYouTubeUrl(ann.url)) {
                  candidateYouTubeUrls.add(ann.url);
                }
              }
            }
          }
        }
      }
    }

    const parsed = parseStructuredJsonReply(interaction.output_text || '');
    if (!parsed) {
      console.warn('[ask-religion] Unparseable structured JSON reply from model; returning 502 without caching.');
      return {
        status: 502,
        headers: { ...JSON_CONTENT_HEADER },
        body: {
          error: 'تعذّر قراءة نتيجة البحث الخارجي بشكل موثق حاليًا؛ تم عرض الأدلة المحلية الموثقة فقط.',
          code: 'invalid_model_payload',
        },
      };
    }

    const serverQuran = getVerifiedServerQuran();

    // Hydrate Quran verses verbatim ONLY from SHA-256 verified local Tanzil v1.1 bundle
    const quranEvidence: Array<{
      surahNumber: number;
      surahName: string;
      ayahNumber: number;
      text: string;
      sourceLabel: string;
      verifiedFromBundle: boolean;
    }> = [];
    const seenVerses = new Set<string>();
    const rawRefs = Array.isArray(parsed.quranRefs) ? parsed.quranRefs : [];
    for (const ref of rawRefs) {
      if (!ref || typeof ref !== 'object') continue;
      const surahNum = Number((ref as { surah?: unknown }).surah);
      const ayahNum = Number((ref as { ayah?: unknown }).ayah);
      if (!Number.isInteger(surahNum) || !Number.isInteger(ayahNum)) continue;
      const key = `${surahNum}:${ayahNum}`;
      if (seenVerses.has(key) || !serverQuran) continue;
      const surah = serverQuran.surahs.get(surahNum);
      const ayah = surah?.ayahs.find((a) => a.number === ayahNum);
      if (surah && ayah) {
        seenVerses.add(key);
        quranEvidence.push({
          surahNumber: surah.number,
          surahName: surah.name,
          ayahNumber: ayah.number,
          text: ayah.text,
          sourceLabel: serverQuran.sourceLabel,
          verifiedFromBundle: true,
        });
      }
    }

    // Collect strictly verified official source links
    const sourceMap = new Map<string, { title: string; url: string; siteName: string; note?: string }>();
    const modelSources = Array.isArray(parsed.sources) ? parsed.sources : [];
    for (const src of modelSources) {
      if (!src || typeof src !== 'object') continue;
      const url = typeof (src as { url?: unknown }).url === 'string' ? (src as { url: string }).url.trim() : '';
      if (!url || !isAllowedOfficialUrl(url)) continue;
      // Strict grounding check: accept ONLY URLs actually returned by Search/URL Context citations
      if (!groundedNormSet.has(normalizeUrlForCompare(url))) continue;
      const site = getOfficialSiteByUrl(url);
      sourceMap.set(url, {
        title:
          (typeof (src as { title?: unknown }).title === 'string' && (src as { title: string }).title.trim()) ||
          groundedUrlMap.get(url) ||
          site?.nameAr ||
          'مصدر رسمي موثوق',
        url,
        siteName:
          (typeof (src as { siteName?: unknown }).siteName === 'string' &&
            (src as { siteName: string }).siteName.trim()) ||
          site?.nameAr ||
          'مصدر إسلامي رسمي',
        note:
          typeof (src as { note?: unknown }).note === 'string'
            ? (src as { note: string }).note.trim() || undefined
            : undefined,
      });
    }
    for (const [url, title] of groundedUrlMap) {
      if (sourceMap.has(url)) continue;
      const site = getOfficialSiteByUrl(url);
      sourceMap.set(url, {
        title: title || site?.nameAr || 'مصدر رسمي موثوق',
        url,
        siteName: site?.nameAr || 'مصدر إسلامي رسمي',
      });
    }

    // Collect candidate YouTube links and verify via free YouTube oEmbed
    if (Array.isArray(parsed.youtubeUrls)) {
      for (const u of parsed.youtubeUrls) {
        if (typeof u === 'string' && extractCanonicalYouTubeUrl(u)) {
          candidateYouTubeUrls.add(u);
        }
      }
    }
    const ytVerifier = deps?.verifyYouTubeUrl ?? verifyYouTubeVideoViaOEmbed;
    const verifyPromises = Array.from(candidateYouTubeUrls).slice(0, 4).map((u) => ytVerifier(u));
    const verifiedRaw = await Promise.all(verifyPromises);
    const videos = verifiedRaw.filter((v): v is NonNullable<typeof v> => v !== null);

    // Collect hadith evidence (honestly marked as externally cited, never inventing grade)
    const hadithEvidence: Array<{
      bookName: string;
      hadithNumber?: string | number;
      text: string;
      grade?: string;
      gradeSource?: string;
      verifiedFromLibrary: boolean;
    }> = [];
    if (Array.isArray(parsed.hadithEvidence)) {
      for (const h of parsed.hadithEvidence) {
        if (!h || typeof h !== 'object') continue;
        const bookName =
          typeof (h as { bookName?: unknown }).bookName === 'string'
            ? (h as { bookName: string }).bookName.trim()
            : '';
        const text =
          typeof (h as { text?: unknown }).text === 'string' ? (h as { text: string }).text.trim() : '';
        if (!bookName || !text) continue;
        const num = (h as { hadithNumber?: unknown }).hadithNumber;
        const grade =
          typeof (h as { grade?: unknown }).grade === 'string' ? (h as { grade: string }).grade.trim() : '';
        const gradeSource =
          typeof (h as { gradeSource?: unknown }).gradeSource === 'string'
            ? (h as { gradeSource: string }).gradeSource.trim()
            : '';
        hadithEvidence.push({
          bookName,
          hadithNumber:
            typeof num === 'number' || (typeof num === 'string' && num.trim()) ? (num as string | number) : undefined,
          text,
          grade: grade || undefined,
          gradeSource: gradeSource || undefined,
          verifiedFromLibrary: false,
        });
      }
    }

    const sources = Array.from(sourceMap.values()).slice(0, 8);
    const rawConf = typeof parsed.confidence === 'string' ? parsed.confidence : '';
    const confidence = isPersonalComplex
      ? 'personal_referral'
      : rawConf === 'personal_referral'
        ? 'personal_referral'
        : rawConf === 'grounded_external' && sources.length > 0
          ? 'grounded_external'
          : 'insufficient';

    const payload: Record<string, unknown> = {
      confidence,
      shortAnswer:
        typeof parsed.shortAnswer === 'string' && parsed.shortAnswer.trim()
          ? parsed.shortAnswer.trim()
          : 'لم يتم العثور على مصدر رسمي كافٍ للتحقق من إجابة قاطعة لهذا السؤال.',
      simpleExplanation:
        typeof parsed.simpleExplanation === 'string' && parsed.simpleExplanation.trim()
          ? parsed.simpleExplanation.trim()
          : '',
      fiqhNote:
        typeof parsed.fiqhNote === 'string' && parsed.fiqhNote.trim() ? parsed.fiqhNote.trim() : undefined,
      quranEvidence,
      hadithEvidence,
      scholarViews: Array.isArray(parsed.scholarViews)
        ? parsed.scholarViews.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 6)
        : [],
      sources,
      videos,
      isPersonalComplex: isPersonalComplex || confidence === 'personal_referral',
      externalSearchNote:
        sources.length > 0
          ? 'تم التحقق من المصادر الرسمية المذكورة أدناه عبر فتح صفحاتها الأصلية.'
          : 'لم تتوفر نتائج موثقة كافية من المواقع الرسمية المعتمدة لهذا السؤال.',
    };

    // Strictly cache ONLY genuinely grounded external answers — never cache insufficient/unverified replies
    if (isCacheableAskPayload(payload as { confidence?: string; sources?: unknown[] })) {
      if (askResponseCache.size > 50) {
        const oldestKey = askResponseCache.keys().next().value;
        if (oldestKey) askResponseCache.delete(oldestKey);
      }
      askResponseCache.set(cacheKey, { expiresAt: Date.now() + ASK_CACHE_TTL_MS, payload });
    } else {
      askResponseCache.delete(cacheKey);
    }

    return {
      status: 200,
      headers: { ...JSON_CONTENT_HEADER },
      body: payload,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const isTimeout =
      msg === 'ASK_GEMINI_TIMEOUT' ||
      (err instanceof Error && err.name === 'AbortError') ||
      msg.toLowerCase().includes('timeout') ||
      msg.toLowerCase().includes('aborted');
    const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');

    if (isRateLimit) {
      askCircuitOpenUntil = Date.now() + ASK_CIRCUIT_COOLDOWN_MS;
      const retryAfterSeconds = Math.ceil(ASK_CIRCUIT_COOLDOWN_MS / 1000);
      console.warn(`[ask-religion] HTTP 429 received; circuit breaker opened for ${retryAfterSeconds}s.`);
      return {
        status: 429,
        headers: { ...JSON_CONTENT_HEADER, 'Retry-After': String(retryAfterSeconds) },
        body: {
          error:
            'خدمة البحث الخارجي غير متاحة مؤقتًا بسبب تجاوز الحصة المجانية؛ تم عرض الأدلة المحلية الموثقة المرتبطة بسؤالك فقط.',
          code: 'rate_limited',
          retryAfterSeconds,
        },
      };
    }

    if (isTimeout) {
      console.warn(`[ask-religion] Request timed out after ${ASK_GEMINI_TIMEOUT_MS}ms.`);
      return {
        status: 504,
        headers: { ...JSON_CONTENT_HEADER },
        body: {
          error: 'انتهت مهلة البحث الخارجي المباشر؛ تم عرض الأدلة المحلية الموثقة المتاحة فقط دون انتظار أطول.',
          code: 'timeout',
        },
      };
    }

    console.warn(`[ask-religion] Upstream error: ${msg.slice(0, 160)}`);
    return {
      status: 500,
      headers: { ...JSON_CONTENT_HEADER },
      body: {
        error: 'تعذّر إتمام البحث الخارجي مؤقتًا؛ تم عرض الأدلة المحلية الموثقة المتاحة.',
        code: 'upstream_error',
      },
    };
  }
}
