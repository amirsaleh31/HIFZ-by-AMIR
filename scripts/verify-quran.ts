import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface QuranAyah {
  number: number;
  text: string;
}

interface QuranSurah {
  number: number;
  name: string;
  englishName: string;
  revelationType: string;
  numberOfAyahs: number;
  bismillah: string | null;
  ayahs: QuranAyah[];
}

interface QuranBundle {
  meta: {
    sourceName: string;
    version: string;
    narration: string;
    sourceUrl: string;
    license: string;
    rawFileSha256: string;
    surahCount: number;
    totalAyahs: number;
    copyright: string[];
  };
  surahs: QuranSurah[];
}

interface QuranManifest {
  rawSourceFile: string;
  rawFileSha256: string;
  bundleFile: string;
  bundleSha256: string;
  surahCount: number;
  totalAyahs: number;
  perSurahAyahCounts: Record<string, number>;
  perSurahSha256: Record<string, string>;
}

const sha256 = (input: Buffer | string) => crypto.createHash('sha256').update(input).digest('hex');

const root = process.cwd();
const manifestPath = path.join(root, 'public/quran/quran-manifest.json');
const bundlePath = path.join(root, 'public/quran/quran-uthmani.json');
const rawPath = path.join(root, 'data/quran/tanzil-uthmani-v1.1.txt');

const manifest: QuranManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const rawBuf = fs.readFileSync(rawPath);
const bundleBuf = fs.readFileSync(bundlePath);
const bundle: QuranBundle = JSON.parse(bundleBuf.toString('utf8'));

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`QURAN VERIFICATION FAILED: ${message}`);
  }
}

// 1. Raw source file SHA-256
const actualRawSha = sha256(rawBuf);
assert(
  actualRawSha === manifest.rawFileSha256 && actualRawSha === bundle.meta.rawFileSha256,
  `Raw SHA-256 mismatch (expected ${manifest.rawFileSha256}, got ${actualRawSha})`,
);

// 2. Compiled bundle SHA-256
const actualBundleSha = sha256(bundleBuf);
assert(
  actualBundleSha === manifest.bundleSha256,
  `Bundle SHA-256 mismatch (expected ${manifest.bundleSha256}, got ${actualBundleSha})`,
);

// 3. Copyright header preserved verbatim
assert(
  bundle.meta.copyright.some((l) => l.includes('Tanzil')) &&
    bundle.meta.copyright.some((l) => l.includes('Creative Commons Attribution 3.0')),
  'Missing Tanzil copyright/license block in bundle metadata',
);

// 4. Surah count & strict ordering 1..114
assert(bundle.surahs.length === 114 && manifest.surahCount === 114, `Expected 114 surahs, got ${bundle.surahs.length}`);

let totalAyahs = 0;
for (let i = 0; i < bundle.surahs.length; i++) {
  const s = bundle.surahs[i];
  const expectedNum = i + 1;
  assert(s.number === expectedNum, `Surah ordering error at index ${i}: expected ${expectedNum}, got ${s.number}`);
  assert(
    s.ayahs.length === s.numberOfAyahs && s.ayahs.length === manifest.perSurahAyahCounts[String(s.number)],
    `Ayah count mismatch in surah ${s.number}`,
  );
  for (let j = 0; j < s.ayahs.length; j++) {
    const ay = s.ayahs[j];
    assert(ay.number === j + 1, `Ayah ordering error in surah ${s.number}: expected ${j + 1}, got ${ay.number}`);
    assert(ay.text.trim().length > 0, `Empty ayah text at ${s.number}:${ay.number}`);
  }
  const actualSurahSha = sha256(s.ayahs.map((x) => `${s.number}:${x.number}:${x.text}`).join('\n'));
  assert(actualSurahSha === manifest.perSurahSha256[String(s.number)], `Surah ${s.number} SHA-256 mismatch`);
  totalAyahs += s.ayahs.length;
}

assert(totalAyahs === 6236 && manifest.totalAyahs === 6236, `Expected 6236 total ayahs, got ${totalAyahs}`);

// 5. Mutation sensitivity test (detect even a single diacritic/character alteration)
const firstSurah = bundle.surahs[0];
const tampered = firstSurah.ayahs.map((x, idx) =>
  idx === 0 ? { ...x, text: x.text.replace('\u064E', '\u0650') } : x,
);
const tamperedSha = sha256(tampered.map((x) => `1:${x.number}:${x.text}`).join('\n'));
assert(tamperedSha !== manifest.perSurahSha256['1'], 'Mutation test failed: single harakah flip was not detected');

console.log('✓ Raw Tanzil v1.1 SHA-256 verified:', actualRawSha);
console.log('✓ Bundle JSON SHA-256 verified:', actualBundleSha);
console.log('✓ All 114 surahs and 6,236 ayahs ordered & hashed (per-surah SHA-256 matched)');
console.log('✓ Copyright attribution block preserved');
console.log('✓ Mutation detection test passed (single diacritic flip caught)');
console.log('Note: Automated verification proves byte-level source consistency, NOT religious certification.');
