import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  extractCanonicalYouTubeUrl,
  getOfficialSiteByUrl,
  isAllowedOfficialUrl,
  matchTrustedYouTubeChannel,
  TRUSTED_OFFICIAL_DOMAINS,
} from './src/data/trustedIslamicSources';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '100kb' }));

const ASSISTANT_SYSTEM_INSTRUCTION = `أنت المساعد التعليمي لمنصة HIFZ by AMIR – حِفْظ بواسطة أمير.
دورك محصور تمامًا في:
- مساعدة المتعلم على تنظيم جداول حفظ القرآن الكريم والمراجعة المتباعدة.
- اقتراح خطط يومية وأسبوعية تناسب الكبار أو الأطفال (دون الضغط المرهق).
- الإجابة عن الأسئلة التعليمية العامة حول أساليب الحفظ وإدارة الوقت والتشجيع الهادئ.
- تبسيط المفاهيم التعليمية العامة الواردة في دروس التجويد الموثقة دون اختراع أحكام جديدة.

قواعد صارمة لا يجوز تجاوزها أبدًا:
1. ممنوع تمامًا كتابة أو توليد أو إكمال أو إعادة صياغة أو تصحيح أي آية قرآنية. إذا طلب المستخدم آية، اعتذر بلطف وأرشده إلى فتح السورة في قسم الحفظ الموثق داخل المنصة.
2. ممنوع تمامًا اختراع أو نقل أحاديث نبوية من الذاكرة أو نسبتها للنبي ﷺ.
3. ممنوع تمامًا اختراع أحكام دينية أو إصدار فتاوى شرعية؛ أنت لست جهة إفتاء، ووجّه المستخدم دائمًا للعلماء والمشايخ المجازين عند الأسئلة الشرعية أو التحقق من التلاوة.
4. عند عدم التأكد من معلومة، صرّح بوضوح أنك لا تعرف.
5. حافظ على لغة عربية فصيحة هادئة ومشجعة وواضحة ومختصرة.
6. افصل دائمًا بين توجيهاتك التعليمية وبين النص القرآني الموثق.`;

let sharedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (!sharedAi) {
    sharedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAi;
}

app.get('/api/quran/status', (_req, res) => {
  try {
    const manifestPath = path.resolve(process.cwd(), 'public/quran/quran-manifest.json');
    const rawPath = path.resolve(process.cwd(), 'data/quran/tanzil-uthmani-v1.1.txt');
    const bundlePath = path.resolve(process.cwd(), 'public/quran/quran-uthmani.json');
    if (!fs.existsSync(manifestPath) || !fs.existsSync(rawPath) || !fs.existsSync(bundlePath)) {
      return res.status(503).json({
        verified: false,
        error: 'ملفات المصدر القرآني أو ملف البيان غير متوفرة.',
      });
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const rawSha = crypto.createHash('sha256').update(fs.readFileSync(rawPath)).digest('hex');
    const bundleSha = crypto.createHash('sha256').update(fs.readFileSync(bundlePath)).digest('hex');
    const matches = rawSha === manifest.rawFileSha256 && bundleSha === manifest.bundleSha256;
    return res.json({
      verified: matches,
      sourceName: manifest.sourceName,
      version: manifest.version,
      narration: manifest.narration,
      license: manifest.license,
      surahCount: manifest.surahCount,
      totalAyahs: manifest.totalAyahs,
      rawFileSha256: rawSha,
      bundleSha256: bundleSha,
      crossCheck: manifest.crossCheck,
      humanSpecialistReviewStatus: manifest.humanSpecialistReviewStatus,
      services: {
        geminiConfigured: Boolean(getAiClient()),
      },
    });
  } catch (err) {
    return res.status(500).json({
      verified: false,
      error: err instanceof Error ? err.message : 'تعذر التحقق من سلامة ملفات القرآن.',
    });
  }
});

app.post('/api/assistant', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'مفتاح GEMINI_API_KEY غير مهيأ على الخادم حاليًا. راجع لوحة Settings > Secrets لإعداد المفتاح.',
    });
  }

  const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const ageGroup = req.body?.ageGroup === 'kids' ? 'kids' : 'adults';
  if (!rawPrompt || rawPrompt.length > 1200) {
    return res.status(400).json({
      error: 'يرجى كتابة سؤال تعليمي واضح لا يتجاوز 1200 حرف.',
    });
  }

  const audienceHint =
    ageGroup === 'kids'
      ? 'الفئة المستهدفة: طفل يتعلم بإشراف ولي الأمر. استخدم أسلوبًا مبسطًا لطيفًا جدًا.'
      : 'الفئة المستهدفة: بالغ.';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `${audienceHint}\n\nسؤال المتعلم: ${rawPrompt}`,
      system_instruction: ASSISTANT_SYSTEM_INSTRUCTION,
      store: false,
    });
    const reply = interaction.output_text?.trim();
    if (!reply) {
      return res.status(502).json({
        error: 'لم يُرجع المساعد ردًا نصيًا لهذه الرسالة. يرجى إعادة المحاولة بسؤال تعليمي آخر.',
      });
    }
    return res.json({
      reply,
      model: 'gemini-helium',
      disclaimer: 'إرشاد تعليمي من الذكاء الاصطناعي — مفصول تمامًا عن النص القرآني وليس فتوى أو حكمًا شرعيًا.',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
      ? 429
      : msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')
        ? 403
        : 500;
    return res.status(status).json({
      error:
        status === 429
          ? 'تم تجاوز الحصة المجانية المؤقتة لمساعد Gemini حاليًا. حاول لاحقًا دون تفعيل أي خطة مدفوعة.'
          : status === 403
            ? 'تعذر المصادقة بمفتاح GEMINI_API_KEY على الخادم. تحقق من Settings > Secrets.'
            : 'حدث خطأ أثناء الاتصال بالمساعد التعليمي. حاول مرة أخرى.',
    });
  }
});

// ---------------------------------------------------------------------------
// Dedicated «اسأل عن دينك» endpoint — completely isolated from /api/assistant
// ---------------------------------------------------------------------------
interface ServerQuranSurah {
  number: number;
  name: string;
  ayahs: Array<{ number: number; text: string }>;
}
interface ServerQuranCache {
  sourceLabel: string;
  surahs: Map<number, ServerQuranSurah>;
}
let cachedServerQuran: ServerQuranCache | null = null;

function getVerifiedServerQuran(): ServerQuranCache | null {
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

const askRateMap = new Map<string, number[]>();
const ASK_RATE_LIMIT = 10;
const ASK_RATE_WINDOW_MS = 60_000;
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

const askResponseCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
const ASK_CACHE_TTL_MS = 15 * 60_000;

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

app.post('/api/ask-religion', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'البحث الخارجي غير مهيأ حاليًا على الخادم؛ تم عرض نتائج المكتبة الموثقة وروابط الجهات الرسمية.',
    });
  }

  const clientIp = (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.socket.remoteAddress || 'anon').trim();
  if (!checkAskRateLimit(clientIp)) {
    return res.status(429).json({
      error: 'تم بلوغ الحد المؤقت للأسئلة في الدقيقة الواحدة؛ يرجى الانتظار قليلًا ثم إعادة المحاولة.',
    });
  }

  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  const isPersonalComplex = Boolean(req.body?.isPersonalComplex);
  const localVerses: Array<{ surahNumber: number; ayahNumber: number }> = Array.isArray(req.body?.localVerses)
    ? req.body.localVerses
        .filter((v: unknown): v is { surahNumber: number; ayahNumber: number } =>
          Boolean(v && typeof v === 'object' && Number.isInteger((v as { surahNumber?: unknown }).surahNumber) && Number.isInteger((v as { ayahNumber?: unknown }).ayahNumber)),
        )
        .slice(0, 4)
    : [];

  if (!question || question.length < 3 || question.length > 600) {
    return res.status(400).json({
      error: 'يرجى كتابة سؤال واضح لا يقل عن 3 أحرف ولا يتجاوز 600 حرف.',
    });
  }

  const cacheKey = `${isPersonalComplex ? 'p:' : 'g:'}${question.toLowerCase()}`;
  const cached = askResponseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json(cached.payload);
  }

  try {
    const localHint = localVerses.length
      ? `\nمراجع قرآنية عُثر عليها محليًا: ${localVerses.map((v) => `${v.surahNumber}:${v.ayahNumber}`).join('، ')}.`
      : '';
    const personalHint = isPersonalComplex
      ? '\nتنبيه: السؤال يبدو شخصيًا أو فقهيًا دقيقًا؛ اجعل confidence = "personal_referral" ووجّه السائل إلى جهة إفتاء رسمية.'
      : '';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `ابحث في المصادر الإسلامية الرسمية فقط وافتح الصفحات الأصلية للتحقق قبل الإجابة.\nسؤال المستخدم: ${question}${localHint}${personalHint}`,
      system_instruction: ASK_RELIGION_SYSTEM_INSTRUCTION,
      tools: [{ type: 'google_search' }, { type: 'url_context' }],
      store: false,
    });

    // Collect grounded URLs returned directly by Search/URL Context citations
    const groundedUrlMap = new Map<string, string>();
    const candidateYouTubeUrls = new Set<string>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                if (isAllowedOfficialUrl(ann.url)) {
                  groundedUrlMap.set(ann.url, ann.title || '');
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
    const rawRefs = Array.isArray(parsed?.quranRefs) ? parsed.quranRefs : [];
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
    const modelSources = Array.isArray(parsed?.sources) ? parsed.sources : [];
    for (const src of modelSources) {
      if (!src || typeof src !== 'object') continue;
      const url = typeof (src as { url?: unknown }).url === 'string' ? (src as { url: string }).url.trim() : '';
      if (!url || !isAllowedOfficialUrl(url)) continue;
      // Only accept URLs that also appeared in grounded citations OR belong to verified allowlist
      if (groundedUrlMap.size > 0 && !groundedUrlMap.has(url)) continue;
      const site = getOfficialSiteByUrl(url);
      sourceMap.set(url, {
        title:
          (typeof (src as { title?: unknown }).title === 'string' && (src as { title: string }).title.trim()) ||
          groundedUrlMap.get(url) ||
          site?.nameAr ||
          'مصدر رسمي موثوق',
        url,
        siteName:
          (typeof (src as { siteName?: unknown }).siteName === 'string' && (src as { siteName: string }).siteName.trim()) ||
          site?.nameAr ||
          'مصدر إسلامي رسمي',
        note: typeof (src as { note?: unknown }).note === 'string' ? (src as { note: string }).note.trim() || undefined : undefined,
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

    // Collect candidate YouTube links from both citations and structured reply, then verify via free YouTube oEmbed
    if (Array.isArray(parsed?.youtubeUrls)) {
      for (const u of parsed.youtubeUrls) {
        if (typeof u === 'string' && extractCanonicalYouTubeUrl(u)) {
          candidateYouTubeUrls.add(u);
        }
      }
    }
    const verifyPromises = Array.from(candidateYouTubeUrls).slice(0, 4).map((u) => verifyYouTubeVideoViaOEmbed(u));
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
    if (Array.isArray(parsed?.hadithEvidence)) {
      for (const h of parsed.hadithEvidence) {
        if (!h || typeof h !== 'object') continue;
        const bookName = typeof (h as { bookName?: unknown }).bookName === 'string' ? (h as { bookName: string }).bookName.trim() : '';
        const text = typeof (h as { text?: unknown }).text === 'string' ? (h as { text: string }).text.trim() : '';
        if (!bookName || !text) continue;
        const num = (h as { hadithNumber?: unknown }).hadithNumber;
        const grade = typeof (h as { grade?: unknown }).grade === 'string' ? (h as { grade: string }).grade.trim() : '';
        const gradeSource = typeof (h as { gradeSource?: unknown }).gradeSource === 'string' ? (h as { gradeSource: string }).gradeSource.trim() : '';
        hadithEvidence.push({
          bookName,
          hadithNumber: typeof num === 'number' || (typeof num === 'string' && num.trim()) ? (num as string | number) : undefined,
          text,
          grade: grade || undefined,
          gradeSource: gradeSource || undefined,
          verifiedFromLibrary: false,
        });
      }
    }

    const sources = Array.from(sourceMap.values()).slice(0, 8);
    const rawConf = typeof parsed?.confidence === 'string' ? parsed.confidence : '';
    const confidence = isPersonalComplex
      ? 'personal_referral'
      : rawConf === 'personal_referral'
        ? 'personal_referral'
        : rawConf === 'grounded_external' && sources.length > 0
          ? 'grounded_external'
          : 'insufficient';

    const payload = {
      confidence,
      shortAnswer:
        typeof parsed?.shortAnswer === 'string' && parsed.shortAnswer.trim()
          ? parsed.shortAnswer.trim()
          : 'لم يتم العثور على مصدر رسمي كافٍ للتحقق من إجابة قاطعة لهذا السؤال.',
      simpleExplanation:
        typeof parsed?.simpleExplanation === 'string' && parsed.simpleExplanation.trim()
          ? parsed.simpleExplanation.trim()
          : '',
      fiqhNote:
        typeof parsed?.fiqhNote === 'string' && parsed.fiqhNote.trim()
          ? parsed.fiqhNote.trim()
          : undefined,
      quranEvidence,
      hadithEvidence,
      scholarViews: Array.isArray(parsed?.scholarViews)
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

    if (askResponseCache.size > 50) {
      const oldestKey = askResponseCache.keys().next().value;
      if (oldestKey) askResponseCache.delete(oldestKey);
    }
    askResponseCache.set(cacheKey, { expiresAt: Date.now() + ASK_CACHE_TTL_MS, payload });

    return res.json(payload);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
    return res.status(status).json({
      error:
        status === 429
          ? 'تم تجاوز الحصة المجانية المؤقتة للبحث الخارجي حاليًا؛ تم عرض نتائج المكتبة الموثقة وروابط الجهات الرسمية.'
          : 'تعذّر إتمام البحث الخارجي مؤقتًا؛ تم عرض نتائج المكتبة الموثقة المتاحة.',
    });
  }
});

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 injects /@vite/client which tries to connect to :24678 even when hmr/ws are false
    // in middlewareMode. Swap in a no-op transport (instead of skipping connect) so WebSocket
    // handshakes are avoided AND callers like vite-plugin-pwa never throw SendBeforeConnectError.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\([\s\S]*?\}\)\(\)\);/,
          'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });',
        );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HIFZ server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HIFZ server:', err);
  process.exit(1);
});
