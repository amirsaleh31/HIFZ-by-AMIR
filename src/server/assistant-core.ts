import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

export interface AssistantRequestInput {
  method?: string;
  body?: unknown;
  clientIp?: string;
}

export interface AssistantResponseOutput {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

const ASSISTANT_RATE_LIMIT = 12;
const ASSISTANT_RATE_WINDOW_MS = 60_000;
const ASSISTANT_DAILY_CAP = Math.max(10, Number(process.env.ASSISTANT_DAILY_CAP || 150));
const ASSISTANT_TIMEOUT_MS = 18_000;
const assistantRateMap = new Map<string, number[]>();
let assistantDailyDayKey = '';
let assistantDailyCount = 0;

function getUtcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function resetAssistantServerStateForTests(): void {
  assistantRateMap.clear();
  assistantDailyDayKey = '';
  assistantDailyCount = 0;
  sharedAi = null;
  sharedAiKeyHash = '';
}

function checkAssistantRateLimit(ip: string): { ok: boolean; reason?: 'per_ip_minute' | 'daily_budget' } {
  const now = Date.now();
  const dayKey = getUtcDayKey(now);
  if (assistantDailyDayKey !== dayKey) {
    assistantDailyDayKey = dayKey;
    assistantDailyCount = 0;
  }
  if (assistantDailyCount >= ASSISTANT_DAILY_CAP) {
    return { ok: false, reason: 'daily_budget' };
  }
  const list = (assistantRateMap.get(ip) ?? []).filter((t) => now - t < ASSISTANT_RATE_WINDOW_MS);
  if (list.length >= ASSISTANT_RATE_LIMIT) {
    assistantRateMap.set(ip, list);
    return { ok: false, reason: 'per_ip_minute' };
  }
  list.push(now);
  assistantRateMap.set(ip, list);
  assistantDailyCount += 1;
  if (assistantRateMap.size > 500) {
    for (const [k, v] of assistantRateMap) {
      if (v.every((t) => now - t >= ASSISTANT_RATE_WINDOW_MS)) assistantRateMap.delete(k);
    }
  }
  return { ok: true };
}

function withAssistantTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('ASSISTANT_TIMEOUT');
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
let sharedAiKeyHash = '';

export function getSharedAssistantAiClient(): GoogleGenAI | null {
  const raw = process.env.GEMINI_API_KEY;
  if (typeof raw !== 'string') return null;
  const key = raw.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  const keyHash = crypto.createHash('sha256').update(key).digest('hex');
  if (!sharedAi || sharedAiKeyHash !== keyHash) {
    sharedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: ASSISTANT_TIMEOUT_MS,
        retryOptions: { attempts: 1 },
      },
    });
    sharedAiKeyHash = keyHash;
  }
  return sharedAi;
}

export async function handleAssistantRequest(
  input: AssistantRequestInput,
  deps?: {
    createReply?: (params: { prompt: string; ageGroup: 'kids' | 'adults' }) => Promise<string | undefined>;
    isConfigured?: () => boolean;
  },
): Promise<AssistantResponseOutput> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-RateLimit-Scope': 'process-memory-only',
  };
  const method = (input.method || 'POST').toUpperCase();
  if (method !== 'POST') {
    return {
      status: 405,
      headers: { ...headers, Allow: 'POST' },
      body: { error: 'طريقة الطلب غير مدعومة. استخدم POST.' },
    };
  }

  const configured = deps?.isConfigured ? deps.isConfigured() : Boolean(getSharedAssistantAiClient());
  if (!configured && !deps?.createReply) {
    return {
      status: 503,
      headers,
      body: {
        error: 'خدمة المساعد التعليمي غير مهيأة على الخادم حاليًا.',
      },
    };
  }

  const clientIp = (input.clientIp || 'anon').trim() || 'anon';
  const rate = checkAssistantRateLimit(clientIp);
  if (!rate.ok) {
    const isDaily = rate.reason === 'daily_budget';
    return {
      status: 429,
      headers: { ...headers, 'Retry-After': isDaily ? '3600' : '60' },
      body: {
        error: isDaily
          ? 'تم بلوغ السقف اليومي المؤقت لطلبات المساعد التعليمي على هذا الخادم؛ يمكنك مواصلة استخدام جميع أقسام التطبيق المحلية.'
          : 'تم بلوغ الحد المؤقت للرسائل في الدقيقة الواحدة؛ يرجى الانتظار قليلًا ثم إعادة المحاولة.',
        code: isDaily ? 'daily_budget_reached' : 'client_rate_limited',
        rateLimitScope: 'process-memory-only',
      },
    };
  }

  const payload = input.body && typeof input.body === 'object' ? (input.body as Record<string, unknown>) : {};
  const rawPrompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
  const ageGroup: 'kids' | 'adults' = payload.ageGroup === 'kids' ? 'kids' : 'adults';
  if (!rawPrompt || rawPrompt.length < 2 || rawPrompt.length > 1200) {
    return {
      status: 400,
      headers,
      body: {
        error: 'يرجى كتابة سؤال تعليمي واضح بين حرفين و1200 حرف.',
      },
    };
  }

  try {
    let reply: string | undefined;
    if (deps?.createReply) {
      reply = (await withAssistantTimeout(deps.createReply({ prompt: rawPrompt, ageGroup }), ASSISTANT_TIMEOUT_MS))?.trim();
    } else {
      const ai = getSharedAssistantAiClient();
      if (!ai) {
        return {
          status: 503,
          headers,
          body: { error: 'خدمة المساعد التعليمي غير مهيأة على الخادم حاليًا.' },
        };
      }
      const audienceHint =
        ageGroup === 'kids'
          ? 'الفئة المستهدفة: طفل يتعلم بإشراف ولي الأمر. استخدم أسلوبًا مبسطًا لطيفًا جدًا.'
          : 'الفئة المستهدفة: بالغ.';
      const interaction = await withAssistantTimeout(
        ai.interactions.create({
          model: 'gemini-helium',
          input: `${audienceHint}\n\nسؤال المتعلم: ${rawPrompt}`,
          system_instruction: ASSISTANT_SYSTEM_INSTRUCTION,
          store: false,
        }),
        ASSISTANT_TIMEOUT_MS,
      );
      reply = interaction.output_text?.trim();
    }

    if (!reply) {
      return {
        status: 502,
        headers,
        body: {
          error: 'لم يُرجع المساعد ردًا نصيًا لهذه الرسالة. يرجى إعادة المحاولة بسؤال تعليمي آخر.',
        },
      };
    }

    return {
      status: 200,
      headers,
      body: {
        reply,
        model: 'gemini-helium',
        disclaimer: 'إرشاد تعليمي من الذكاء الاصطناعي — مفصول تمامًا عن النص القرآني وليس فتوى أو حكمًا شرعيًا.',
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const name = err instanceof Error ? err.name : '';
    const status =
      msg === 'ASSISTANT_TIMEOUT' || name === 'AbortError'
        ? 504
        : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
          ? 429
          : msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')
            ? 502
            : 500;
    return {
      status,
      headers: status === 429 ? { ...headers, 'Retry-After': '60' } : headers,
      body: {
        error:
          status === 504
            ? 'انتهت مهلة الاتصال بالمساعد التعليمي. يرجى المحاولة مرة أخرى.'
            : status === 429
              ? 'تم تجاوز الحصة المجانية المؤقتة للمساعد التعليمي حاليًا. حاول لاحقًا دون تفعيل أي خطة مدفوعة.'
              : status === 502
                ? 'تعذّر التحقق من صلاحية خدمة المساعد التعليمي على الخادم حاليًا.'
                : 'حدث خطأ أثناء الاتصال بالمساعد التعليمي. حاول مرة أخرى.',
      },
    };
  }
}
