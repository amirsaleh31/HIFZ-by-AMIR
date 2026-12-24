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
  meta: { rawFileSha256: string; surahCount: number; totalAyahs: number };
  surahs: QuranSurah[];
}

interface AlQuranMetaRef {
  surah: number;
  ayah: number;
}

interface AlQuranMetaResponse {
  data: {
    pages: { count: number; references: AlQuranMetaRef[] };
    juzs: { count: number; references: AlQuranMetaRef[] };
    hizbQuarters: { count: number; references: AlQuranMetaRef[] };
    sajdas: { count: number; references: Array<{ surah: number; ayah: number; recommended: boolean; obligatory: boolean }> };
  };
}

interface IslamicDataPagesMap {
  metadata: {
    id: string;
    name_ar: string;
    name_en: string;
    total_pages: number;
    resolution: string;
    format: string;
    cdn_pattern: string;
  };
  pages: Array<{
    page: number;
    surah_start: number;
    surah_name_ar: string;
    ayah_start: number;
    juz: number;
    cdn_url: string;
  }>;
}

interface GitTreeItem {
  path: string;
  size?: number;
  sha?: string;
}

function sha256Hex(buf: Buffer | string): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function ayahKey(surah: number, ayah: number): number {
  return surah * 1000 + ayah;
}

async function main() {
  const root = process.cwd();
  const bundlePath = path.join(root, 'public/quran/quran-uthmani.json');
  const manifestPath = path.join(root, 'public/quran/quran-manifest.json');
  const bundleBuf = fs.readFileSync(bundlePath);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    bundleSha256: string;
    rawFileSha256: string;
  };

  if (sha256Hex(bundleBuf) !== manifest.bundleSha256) {
    throw new Error('STOP: quran-uthmani.json failed SHA-256 verification before building Mushaf metadata.');
  }

  const bundle: QuranBundle = JSON.parse(bundleBuf.toString('utf8'));
  const flatAyahs: Array<{ surah: number; ayah: number; index: number }> = [];
  const ayahToFlatIndex = new Map<string, number>();

  for (const s of bundle.surahs) {
    for (const a of s.ayahs) {
      const idx = flatAyahs.length;
      flatAyahs.push({ surah: s.number, ayah: a.number, index: idx });
      ayahToFlatIndex.set(`${s.number}:${a.number}`, idx);
    }
  }
  if (flatAyahs.length !== 6236) {
    throw new Error(`Expected 6236 ayahs in Tanzil bundle, found ${flatAyahs.length}`);
  }

  console.log('Fetching api.alquran.cloud/v1/meta ...');
  const metaRes = await fetch('https://api.alquran.cloud/v1/meta');
  if (!metaRes.ok) throw new Error(`HTTP ${metaRes.status} from api.alquran.cloud/v1/meta`);
  const metaJson = (await metaRes.json()) as AlQuranMetaResponse;
  const { pages: aqPages, juzs: aqJuzs, hizbQuarters: aqQuarters, sajdas: aqSajdas } = metaJson.data;

  if (aqPages.count !== 604 || aqPages.references.length !== 604) {
    throw new Error(`Expected 604 pages, got ${aqPages.references.length}`);
  }
  if (aqJuzs.count !== 30 || aqJuzs.references.length !== 30) {
    throw new Error(`Expected 30 juzs, got ${aqJuzs.references.length}`);
  }
  if (aqQuarters.count !== 240 || aqQuarters.references.length !== 240) {
    throw new Error(`Expected 240 hizb quarters, got ${aqQuarters.references.length}`);
  }

  console.log('Fetching AhmedElaaserAI/islamic-data-json pages-map.json ...');
  const mapRes = await fetch('https://cdn.jsdelivr.net/gh/AhmedElaaserAI/islamic-data-json@main/mushaf/pages-map.json');
  if (!mapRes.ok) throw new Error(`HTTP ${mapRes.status} from pages-map.json`);
  const pagesMap = (await mapRes.json()) as IslamicDataPagesMap;
  if (pagesMap.pages.length !== 604) {
    throw new Error(`Expected 604 entries in pages-map.json, got ${pagesMap.pages.length}`);
  }

  console.log('Fetching GitHub tree byte sizes for all 604 madinah-pages PNGs ...');
  const treeRes = await fetch(
    'https://api.github.com/repos/AhmedElaaserAI/islamic-data-json/git/trees/main?recursive=1',
    { headers: { 'User-Agent': 'hifz-by-amir-mushaf-builder' } },
  );
  if (!treeRes.ok) throw new Error(`HTTP ${treeRes.status} from GitHub tree API`);
  const treeJson = (await treeRes.json()) as { tree: GitTreeItem[] };
  const pageSizesByNum = new Map<number, { size: number; gitSha: string }>();
  for (const item of treeJson.tree) {
    const match = /^mushaf\/madinah-pages\/(\d+)\.png$/.exec(item.path);
    if (match && typeof item.size === 'number' && typeof item.sha === 'string') {
      pageSizesByNum.set(Number(match[1]), { size: item.size, gitSha: item.sha });
    }
  }
  if (pageSizesByNum.size !== 604) {
    throw new Error(`Expected 604 PNG files in repo tree, found ${pageSizesByNum.size}`);
  }

  // Cross-check ALL 604 page starts against BOTH sources + Tanzil flat index
  const juzStartIndices = aqJuzs.references.map((r) => {
    const idx = ayahToFlatIndex.get(`${r.surah}:${r.ayah}`);
    if (idx === undefined) throw new Error(`Juz start ${r.surah}:${r.ayah} missing in Tanzil bundle`);
    return idx;
  });
  const quarterStartIndices = aqQuarters.references.map((r) => {
    const idx = ayahToFlatIndex.get(`${r.surah}:${r.ayah}`);
    if (idx === undefined) throw new Error(`Quarter start ${r.surah}:${r.ayah} missing in Tanzil bundle`);
    return idx;
  });

  function findJuzForFlatIndex(idx: number): number {
    let juz = 1;
    for (let i = 0; i < juzStartIndices.length; i++) {
      if (juzStartIndices[i] <= idx) juz = i + 1;
      else break;
    }
    return juz;
  }

  function findQuarterForFlatIndex(idx: number): number {
    let q = 1;
    for (let i = 0; i < quarterStartIndices.length; i++) {
      if (quarterStartIndices[i] <= idx) q = i + 1;
      else break;
    }
    return q;
  }

  const pageEntries: Array<{
    page: number;
    startSurah: number;
    startAyah: number;
    endSurah: number;
    endAyah: number;
    juz: number;
    hizb: number;
    rub: number;
    surahs: number[];
    ayahCount: number;
  }> = [];

  const pageStartFlatIndices: number[] = [];
  for (let i = 0; i < 604; i++) {
    const pNum = i + 1;
    const aq = aqPages.references[i];
    const im = pagesMap.pages[i];
    if (im.page !== pNum || im.surah_start !== aq.surah || im.ayah_start !== aq.ayah) {
      throw new Error(
        `CRITICAL mismatch on page ${pNum}: islamic-data-json(${im.surah_start}:${im.ayah_start}) vs alquran.cloud(${aq.surah}:${aq.ayah})`,
      );
    }
    const startIdx = ayahToFlatIndex.get(`${aq.surah}:${aq.ayah}`);
    if (startIdx === undefined) {
      throw new Error(`Page ${pNum} start ${aq.surah}:${aq.ayah} not found in Tanzil bundle`);
    }
    if (i === 0 && startIdx !== 0) {
      throw new Error('Page 1 must start at 1:1');
    }
    if (i > 0 && startIdx <= pageStartFlatIndices[i - 1]) {
      throw new Error(`Non-increasing page start at page ${pNum}`);
    }
    pageStartFlatIndices.push(startIdx);
  }

  let totalMappedAyahs = 0;
  for (let i = 0; i < 604; i++) {
    const startIdx = pageStartFlatIndices[i];
    const endIdx = i < 603 ? pageStartFlatIndices[i + 1] - 1 : flatAyahs.length - 1;
    const startRef = flatAyahs[startIdx];
    const endRef = flatAyahs[endIdx];
    const juz = findJuzForFlatIndex(startIdx);
    const quarter = findQuarterForFlatIndex(startIdx);
    const hizb = Math.ceil(quarter / 4);
    const surahSet = new Set<number>();
    for (let k = startIdx; k <= endIdx; k++) {
      surahSet.add(flatAyahs[k].surah);
    }
    const ayahCount = endIdx - startIdx + 1;
    totalMappedAyahs += ayahCount;
    pageEntries.push({
      page: i + 1,
      startSurah: startRef.surah,
      startAyah: startRef.ayah,
      endSurah: endRef.surah,
      endAyah: endRef.ayah,
      juz,
      hizb,
      rub: quarter,
      surahs: Array.from(surahSet),
      ayahCount,
    });
  }

  if (totalMappedAyahs !== 6236) {
    throw new Error(`Expected 6236 total mapped ayahs across 604 pages, got ${totalMappedAyahs}`);
  }

  // Helper to resolve page number for any flat index
  function findPageForFlatIndex(idx: number): number {
    let low = 0;
    let high = 603;
    while (low <= high) {
      const mid = (low + high) >> 1;
      const start = pageStartFlatIndices[mid];
      const nextStart = mid < 603 ? pageStartFlatIndices[mid + 1] : 6236;
      if (idx < start) high = mid - 1;
      else if (idx >= nextStart) low = mid + 1;
      else return mid + 1;
    }
    return 1;
  }

  const surahStartPages: Record<string, number> = {};
  for (const s of bundle.surahs) {
    const idx = ayahToFlatIndex.get(`${s.number}:1`)!;
    surahStartPages[String(s.number)] = findPageForFlatIndex(idx);
  }

  const juzEntries = aqJuzs.references.map((r, i) => {
    const idx = ayahToFlatIndex.get(`${r.surah}:${r.ayah}`)!;
    return {
      juz: i + 1,
      surah: r.surah,
      ayah: r.ayah,
      page: findPageForFlatIndex(idx),
    };
  });

  const hizbEntries: Array<{ hizb: number; juz: number; surah: number; ayah: number; page: number }> = [];
  for (let h = 1; h <= 60; h++) {
    const qIdx = (h - 1) * 4;
    const r = aqQuarters.references[qIdx];
    const flatIdx = ayahToFlatIndex.get(`${r.surah}:${r.ayah}`)!;
    hizbEntries.push({
      hizb: h,
      juz: Math.ceil(h / 2),
      surah: r.surah,
      ayah: r.ayah,
      page: findPageForFlatIndex(flatIdx),
    });
  }

  const sajdaEntries = aqSajdas.references.map((s) => {
    const flatIdx = ayahToFlatIndex.get(`${s.surah}:${s.ayah}`);
    if (flatIdx === undefined) throw new Error(`Sajda ${s.surah}:${s.ayah} missing`);
    return {
      surah: s.surah,
      ayah: s.ayah,
      page: findPageForFlatIndex(flatIdx),
      recommended: Boolean(s.recommended),
      obligatory: Boolean(s.obligatory),
    };
  });

  // Sort sanity check
  for (let i = 1; i < pageEntries.length; i++) {
    if (ayahKey(pageEntries[i].startSurah, pageEntries[i].startAyah) <= ayahKey(pageEntries[i - 1].endSurah, pageEntries[i - 1].endAyah)) {
      throw new Error(`Page boundary overlap at page ${i + 1}`);
    }
  }

  const mushafMeta = {
    schemaVersion: 1,
    edition: 'Madinah Mushaf (Hafs an Asim — 604 pages)',
    generatedAtIso: new Date().toISOString(),
    linkedQuranBundleSha256: manifest.bundleSha256,
    linkedQuranRawSha256: manifest.rawFileSha256,
    sources: {
      text: {
        name: 'Tanzil Project – Quran Text (Uthmani v1.1)',
        url: 'https://tanzil.net',
        license: 'CC BY 3.0',
      },
      pageMetadata: {
        primary: 'https://api.alquran.cloud/v1/meta',
        crossCheckedWith: 'https://cdn.jsdelivr.net/gh/AhmedElaaserAI/islamic-data-json@main/mushaf/pages-map.json',
        pagesCompared: 604,
        mismatches: 0,
      },
      pageImages: {
        name: 'Madinah Mushaf 604 PNG Pages (islamic-data-json CDN)',
        urlPattern: 'https://cdn.jsdelivr.net/gh/AhmedElaaserAI/islamic-data-json@main/mushaf/madinah-pages/{page}.png',
        repositoryUrl: 'https://github.com/AhmedElaaserAI/islamic-data-json',
        repositoryLicense: 'MIT',
        resolution: pagesMap.metadata.resolution || '1200x1941',
        format: 'png',
        totalPages: 604,
        originAttributionNote:
          'تُعرض صور صفحات مصحف المدينة النبوية عبر مستودع islamic-data-json (رخصة المستودع MIT). الحقوق الأصلية لطبعة المصحف وتصميمه تعود لمجمع الملك فهد لطباعة المصحف الشريف، لذا يُنصح بمراجعة شروط الاستخدام المعتمدة عند التوزيع التجاري أو الواسع.',
      },
    },
    counts: {
      pages: 604,
      juzs: 30,
      hizbs: 60,
      quarters: 240,
      sajdas: sajdaEntries.length,
      surahs: 114,
      ayahs: 6236,
    },
    surahStartPages,
    juzs: juzEntries,
    hizbs: hizbEntries,
    sajdas: sajdaEntries,
    pages: pageEntries,
  };

  const outDir = path.join(root, 'public/quran');
  const metaOutPath = path.join(outDir, 'mushaf-meta.json');
  const metaText = JSON.stringify(mushafMeta);
  fs.writeFileSync(metaOutPath, metaText, 'utf8');
  const metaSha256 = sha256Hex(Buffer.from(metaText, 'utf8'));

  const pageAssets: Record<string, { bytes: number; gitBlobSha1: string }> = {};
  let totalImageBytes = 0;
  for (let p = 1; p <= 604; p++) {
    const info = pageSizesByNum.get(p)!;
    pageAssets[String(p)] = { bytes: info.size, gitBlobSha1: info.gitSha };
    totalImageBytes += info.size;
  }

  const pagesManifest = {
    schemaVersion: 1,
    generatedAtIso: new Date().toISOString(),
    metaFile: '/quran/mushaf-meta.json',
    metaBytes: Buffer.byteLength(metaText, 'utf8'),
    metaSha256,
    linkedQuranBundleSha256: manifest.bundleSha256,
    urlPattern: 'https://cdn.jsdelivr.net/gh/AhmedElaaserAI/islamic-data-json@main/mushaf/madinah-pages/{page}.png',
    totalPages: 604,
    totalImageBytes,
    integrityMethod: 'png_magic_plus_exact_bytes_plus_git_blob_sha1',
    integrityNote:
      'يتم التحقق من سلامة كل صفحة مصوّرة عبر ترويسة PNG القياسية، والطول الدقيق بالبايت، وبصمة Git Blob SHA-1 المطابقة لملف المستودع المعتمد، إضافةً إلى حساب SHA-256 محلي عند التخزين في IndexedDB.',
    pages: pageAssets,
  };

  const pagesManifestPath = path.join(outDir, 'mushaf-pages-manifest.json');
  fs.writeFileSync(pagesManifestPath, JSON.stringify(pagesManifest), 'utf8');

  console.log('✓ mushaf-meta.json written:', mushafMeta.counts, 'bytes:', Buffer.byteLength(metaText, 'utf8'));
  console.log('✓ mushaf-meta.json SHA-256:', metaSha256);
  console.log('✓ mushaf-pages-manifest.json written: 604 pages,', (totalImageBytes / 1024 / 1024).toFixed(2), 'MB total');
  console.log('✓ Cross-check mismatches: 0 across all 604 pages & all 6,236 ayahs!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
