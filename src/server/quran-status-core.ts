import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface QuranStatusResponseOutput {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

export function handleQuranStatusRequest(params?: {
  method?: string;
  baseDir?: string;
  geminiConfigured?: boolean;
}): QuranStatusResponseOutput {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  const method = (params?.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    return {
      status: 405,
      headers: { ...headers, Allow: 'GET' },
      body: { verified: false, error: 'طريقة الطلب غير مدعومة. استخدم GET.' },
    };
  }

  try {
    const base = path.resolve(params?.baseDir ?? process.cwd());
    const manifestPath = path.resolve(base, 'public/quran/quran-manifest.json');
    const rawPath = path.resolve(base, 'data/quran/tanzil-uthmani-v1.1.txt');
    const bundlePath = path.resolve(base, 'public/quran/quran-uthmani.json');

    // Boundary safety check
    for (const p of [manifestPath, rawPath, bundlePath]) {
      if (!p.startsWith(base + path.sep)) {
        return {
          status: 400,
          headers,
          body: { verified: false, error: 'مسار غير صالح.' },
        };
      }
    }

    if (!fs.existsSync(manifestPath) || !fs.existsSync(rawPath) || !fs.existsSync(bundlePath)) {
      return {
        status: 503,
        headers,
        body: {
          verified: false,
          error: 'ملفات المصدر القرآني أو ملف البيان غير متوفرة.',
        },
      };
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const rawSha = crypto.createHash('sha256').update(fs.readFileSync(rawPath)).digest('hex');
    const bundleSha = crypto.createHash('sha256').update(fs.readFileSync(bundlePath)).digest('hex');
    const matches = rawSha === manifest.rawFileSha256 && bundleSha === manifest.bundleSha256;

    const geminiConfigured =
      params?.geminiConfigured ??
      Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');

    return {
      status: 200,
      headers,
      body: {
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
          geminiConfigured,
        },
      },
    };
  } catch (err) {
    return {
      status: 500,
      headers,
      body: {
        verified: false,
        error: err instanceof Error ? err.message : 'تعذر التحقق من سلامة ملفات القرآن.',
      },
    };
  }
}
