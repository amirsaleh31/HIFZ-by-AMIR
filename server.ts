import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { handleAskReligionRequest } from './src/server/ask-religion-core';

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
// Dedicated «اسأل عن دينك» endpoint — delegates to shared framework-free core
// (completely isolated from /api/assistant and /api/quran/status)
// ---------------------------------------------------------------------------
app.all('/api/ask-religion', async (req, res) => {
  const clientIp = (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.socket.remoteAddress || 'anon').trim();
  const result = await handleAskReligionRequest({
    method: req.method,
    body: req.body,
    clientIp,
  });
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  return res.status(result.status).json(result.body);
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
