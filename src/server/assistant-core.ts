import { GoogleGenAI } from '@google/genai';

export interface AssistantRequestInput {
  method?: string;
  body?: unknown;
}

export interface AssistantResponseOutput {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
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

export function getSharedAssistantAiClient(): GoogleGenAI | null {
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
        error: 'مفتاح GEMINI_API_KEY غير مهيأ على الخادم حاليًا. راجع إعدادات المتغيرات السرية على الخادم.',
      },
    };
  }

  const payload = input.body && typeof input.body === 'object' ? (input.body as Record<string, unknown>) : {};
  const rawPrompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
  const ageGroup: 'kids' | 'adults' = payload.ageGroup === 'kids' ? 'kids' : 'adults';
  if (!rawPrompt || rawPrompt.length > 1200) {
    return {
      status: 400,
      headers,
      body: {
        error: 'يرجى كتابة سؤال تعليمي واضح لا يتجاوز 1200 حرف.',
      },
    };
  }

  try {
    let reply: string | undefined;
    if (deps?.createReply) {
      reply = (await deps.createReply({ prompt: rawPrompt, ageGroup }))?.trim();
    } else {
      const ai = getSharedAssistantAiClient();
      if (!ai) {
        return {
          status: 503,
          headers,
          body: { error: 'مفتاح GEMINI_API_KEY غير مهيأ على الخادم حاليًا.' },
        };
      }
      const audienceHint =
        ageGroup === 'kids'
          ? 'الفئة المستهدفة: طفل يتعلم بإشراف ولي الأمر. استخدم أسلوبًا مبسطًا لطيفًا جدًا.'
          : 'الفئة المستهدفة: بالغ.';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `${audienceHint}\n\nسؤال المتعلم: ${rawPrompt}`,
        system_instruction: ASSISTANT_SYSTEM_INSTRUCTION,
        store: false,
      });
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
    const status =
      msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
        ? 429
        : msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')
          ? 403
          : 500;
    return {
      status,
      headers,
      body: {
        error:
          status === 429
            ? 'تم تجاوز الحصة المجانية المؤقتة لمساعد Gemini حاليًا. حاول لاحقًا دون تفعيل أي خطة مدفوعة.'
            : status === 403
              ? 'تعذر المصادقة بمفتاح GEMINI_API_KEY على الخادم.'
              : 'حدث خطأ أثناء الاتصال بالمساعد التعليمي. حاول مرة أخرى.',
      },
    };
  }
}
