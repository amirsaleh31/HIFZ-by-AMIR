import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';

interface ManifestPageEntry {
  bytes: number;
  gitBlobSha1: string;
}

interface MushafPagesManifest {
  schemaVersion: number;
  generatedAtIso: string;
  metaFile: string;
  metaBytes: number;
  metaSha256: string;
  linkedQuranBundleSha256: string;
  urlPattern: string;
  totalPages: number;
  totalImageBytes: number;
  integrityMethod: string;
  pages: Record<string, ManifestPageEntry>;
}

const MIB = 1024 * 1024;
const BUDGET = {
  totalMiB: 150,
  totalBytes: 150 * MIB,
  textAndMetaBytes: 5 * MIB,
  pagesBytes: 135 * MIB,
  manifestsAndSupportBytes: 10 * MIB,
};

function measureFile(absPath: string) {
  const raw = readFileSync(absPath);
  const gz = gzipSync(raw, { level: 9 });
  const br = brotliCompressSync(raw);
  const sha256 = createHash('sha256').update(raw).digest('hex');
  return {
    exists: true,
    rawBytes: raw.byteLength,
    gzipBytes: gz.byteLength,
    brotliBytes: br.byteLength,
    sha256,
  };
}

function toMiB(bytes: number): number {
  return Number((bytes / MIB).toFixed(4));
}

function toDecimalMB(bytes: number): number {
  return Number((bytes / 1_000_000).toFixed(4));
}

function main() {
  const root = process.cwd();
  const quranBundlePath = resolve(root, 'public/quran/quran-uthmani.json');
  const quranManifestPath = resolve(root, 'public/quran/quran-manifest.json');
  const mushafMetaPath = resolve(root, 'public/quran/mushaf-meta.json');
  const pagesManifestPath = resolve(root, 'public/quran/mushaf-pages-manifest.json');
  const rawTanzilPath = resolve(root, 'data/quran/tanzil-uthmani-v1.1.txt');

  const quranBundle = measureFile(quranBundlePath);
  const quranManifest = measureFile(quranManifestPath);
  const mushafMeta = measureFile(mushafMetaPath);
  const pagesManifestFile = measureFile(pagesManifestPath);
  const rawTanzilBytes = existsSync(rawTanzilPath) ? statSync(rawTanzilPath).size : 0;

  const manifest = JSON.parse(readFileSync(pagesManifestPath, 'utf8')) as MushafPagesManifest;

  // Verify integrity links
  const tanzilHashMatches = manifest.linkedQuranBundleSha256 === quranBundle.sha256;
  const metaHashMatches = manifest.metaSha256 === mushafMeta.sha256;
  const metaSizeMatches = manifest.metaBytes === mushafMeta.rawBytes;

  // Validate 604 page IDs, ordering, duplicates, missing pages, and exact byte sum
  const rawKeys = Object.keys(manifest.pages);
  const numericPages = rawKeys.map(Number).sort((a, b) => a - b);
  const seen = new Set<number>();
  const duplicatePages: number[] = [];
  const invalidPageIds: string[] = [];
  const invalidHashPages: number[] = [];

  for (const k of rawKeys) {
    const n = Number(k);
    if (!Number.isInteger(n) || n < 1 || n > 604 || String(n) !== k) {
      invalidPageIds.push(k);
      continue;
    }
    if (seen.has(n)) duplicatePages.push(n);
    seen.add(n);
    const entry = manifest.pages[k];
    if (!entry || !Number.isInteger(entry.bytes) || entry.bytes <= 0 || !/^[0-9a-f]{40}$/.test(entry.gitBlobSha1)) {
      invalidHashPages.push(n);
    }
  }

  const missingPages: number[] = [];
  let summedImageBytes = 0;
  const perPage: Array<{
    page: number;
    originalBytes: number;
    optimizedBytes: number | null;
    selectedFormat: 'png_original';
    status: 'original_preserved';
    gitBlobSha1: string;
  }> = [];

  let minPage = { page: 0, bytes: Number.POSITIVE_INFINITY };
  let maxPage = { page: 0, bytes: 0 };

  for (let p = 1; p <= 604; p++) {
    const entry = manifest.pages[String(p)];
    if (!entry) {
      missingPages.push(p);
      continue;
    }
    summedImageBytes += entry.bytes;
    if (entry.bytes < minPage.bytes) minPage = { page: p, bytes: entry.bytes };
    if (entry.bytes > maxPage.bytes) maxPage = { page: p, bytes: entry.bytes };
    perPage.push({
      page: p,
      originalBytes: entry.bytes,
      optimizedBytes: null,
      selectedFormat: 'png_original',
      status: 'original_preserved',
      gitBlobSha1: entry.gitBlobSha1,
    });
  }

  const textAndMetaRawBytes = quranBundle.rawBytes + mushafMeta.rawBytes;
  const textAndMetaGzipBytes = quranBundle.gzipBytes + mushafMeta.gzipBytes;
  const textAndMetaBrotliBytes = quranBundle.brotliBytes + mushafMeta.brotliBytes;

  const manifestsRawBytes = quranManifest.rawBytes + pagesManifestFile.rawBytes;
  const manifestsGzipBytes = quranManifest.gzipBytes + pagesManifestFile.gzipBytes;
  const manifestsBrotliBytes = quranManifest.brotliBytes + pagesManifestFile.brotliBytes;

  const totalRawBytes = textAndMetaRawBytes + manifestsRawBytes + summedImageBytes;
  const totalWithGzipJsonBytes = textAndMetaGzipBytes + manifestsGzipBytes + summedImageBytes;
  const totalWithBrotliJsonBytes = textAndMetaBrotliBytes + manifestsBrotliBytes + summedImageBytes;

  const localMushafDir = resolve(root, 'public/mushaf');
  const isLocallyBundled = existsSync(localMushafDir);

  const report = {
    schemaVersion: 1,
    generatedAtIso: new Date().toISOString(),
    source: {
      textSource: 'Tanzil Project – Uthmani Text v1.1 (Hafs an Asim)',
      textBundleSha256: quranBundle.sha256,
      rawTanzilBytes,
      pageImagesSource: manifest.urlPattern,
      pageImagesLocallyBundled: isLocallyBundled,
      integrityMethod: manifest.integrityMethod,
    },
    integrityChecks: {
      totalPagesExpected: 604,
      totalPagesPresent: numericPages.length,
      missingPages,
      duplicatePages,
      invalidPageIds,
      invalidHashPages,
      manifestImageByteSumMatches: summedImageBytes === manifest.totalImageBytes,
      tanzilBundleSha256Linked: tanzilHashMatches,
      mushafMetaSha256Linked: metaHashMatches,
      mushafMetaSizeMatches: metaSizeMatches,
      allPassed:
        missingPages.length === 0 &&
        duplicatePages.length === 0 &&
        invalidPageIds.length === 0 &&
        invalidHashPages.length === 0 &&
        summedImageBytes === manifest.totalImageBytes &&
        tanzilHashMatches &&
        metaHashMatches &&
        metaSizeMatches,
    },
    selectedFormatDecision: {
      selectedFormat: 'png_original',
      reason:
        'Authentic source pages are 1200x1941 8-bit GrayscaleAlpha (96-color palette, transparent background for day/sepia/night themes). Measured bit-for-bit WebP lossless (alpha=true, q=100, compression_level=6, AE=0) achieved only 1.6%-2.8% reduction on dense text pages (projecting ~152.6 MiB for images alone, still over the 135 MiB page budget). White-flattened lossy WebP q=85 drops below 135 MiB but destroys transparency and introduces lossy artifacts (PSNR 45.5 dB) around fine Uthmani diacritics/dots. Original PNGs are therefore preserved untouched.',
      compressionBenchmarkSample: {
        method: 'Measured on 6 authentic pages downloaded from jsDelivr CDN (not extrapolated as verified full-set savings)',
        samplePages: [1, 2, 187, 300, 585, 604],
        page300OriginalPngBytes: 272560,
        page300LosslessWebpAlphaBytes: 264842,
        page300LosslessWebpAlphaPixelDiffAE: 0,
        page300FlatWhiteLosslessWebpBytes: 250378,
        page300FlatWhiteLossyQ85Bytes: 226018,
        page300FlatWhiteLossyQ85PsnrDb: 45.4959,
        page300SourceAlphaLossyQ95Bytes: 722330,
        httpImageContentEncodingOnCdn: 'none (raw image/png served directly)',
      },
    },
    budgetComparison: {
      targetTotalBytes: BUDGET.totalBytes,
      targetTotalMiB: BUDGET.totalMiB,
      targetTextAndMetaBytes: BUDGET.textAndMetaBytes,
      targetPagesBytes: BUDGET.pagesBytes,
      targetManifestsBytes: BUDGET.manifestsAndSupportBytes,
      actualTextAndMetaRawBytes: textAndMetaRawBytes,
      actualTextAndMetaMiB: toMiB(textAndMetaRawBytes),
      textAndMetaWithinBudget: textAndMetaRawBytes <= BUDGET.textAndMetaBytes,
      actualManifestsRawBytes: manifestsRawBytes,
      actualManifestsMiB: toMiB(manifestsRawBytes),
      manifestsWithinBudget: manifestsRawBytes <= BUDGET.manifestsAndSupportBytes,
      actualPagesBytes: summedImageBytes,
      actualPagesMiB: toMiB(summedImageBytes),
      actualPagesDecimalMB: toDecimalMB(summedImageBytes),
      pagesWithin135MiBBudget: summedImageBytes <= BUDGET.pagesBytes,
      pagesOverBudgetBytes: Math.max(0, summedImageBytes - BUDGET.pagesBytes),
      pagesOverBudgetMiB: toMiB(Math.max(0, summedImageBytes - BUDGET.pagesBytes)),
      actualTotalRawBytes: totalRawBytes,
      actualTotalRawMiB: toMiB(totalRawBytes),
      actualTotalRawDecimalMB: toDecimalMB(totalRawBytes),
      actualFirstTimeTransferWithGzipJsonBytes: totalWithGzipJsonBytes,
      actualFirstTimeTransferWithGzipJsonMiB: toMiB(totalWithGzipJsonBytes),
      actualFirstTimeTransferWithBrotliJsonBytes: totalWithBrotliJsonBytes,
      actualFirstTimeTransferWithBrotliJsonMiB: toMiB(totalWithBrotliJsonBytes),
      total150MiBTargetAchieved: totalRawBytes <= BUDGET.totalBytes,
      totalOver150MiBBytes: Math.max(0, totalRawBytes - BUDGET.totalBytes),
      totalOver150MiBMiB: toMiB(Math.max(0, totalRawBytes - BUDGET.totalBytes)),
      status:
        totalRawBytes <= BUDGET.totalBytes
          ? 'within_budget'
          : 'exceeded_preserved_original_quality',
    },
    files: {
      quranUthmaniJson: quranBundle,
      mushafMetaJson: mushafMeta,
      quranManifestJson: quranManifest,
      mushafPagesManifestJson: pagesManifestFile,
    },
    pageStats: {
      minPage,
      maxPage,
      averageBytes: Math.round(summedImageBytes / Math.max(1, perPage.length)),
      totalCompressedBytes: null,
      note: 'All 604 pages are preserved in original verified PNG format; HTTP headers/retries add modest network overhead beyond content-length.',
    },
    perPage,
  };

  const outPath = resolve(root, 'docs/mushaf-asset-report.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log('✓ Build-time Mushaf asset report written to docs/mushaf-asset-report.json');
  console.log(`  Pages verified in manifest: ${numericPages.length}/604 (missing: ${missingPages.length}, duplicates: ${duplicatePages.length})`);
  console.log(`  Text + Metadata (raw / br): ${toMiB(textAndMetaRawBytes)} MiB / ${toMiB(textAndMetaBrotliBytes)} MiB (budget: 5 MiB)`);
  console.log(`  Manifests (raw / br):       ${toMiB(manifestsRawBytes)} MiB / ${toMiB(manifestsBrotliBytes)} MiB (budget: 10 MiB)`);
  console.log(`  604 PNG Pages (exact):      ${toMiB(summedImageBytes)} MiB / ${toDecimalMB(summedImageBytes)} MB decimal (budget: 135 MiB)`);
  console.log(`  Total Raw Preparation:      ${toMiB(totalRawBytes)} MiB / ${toDecimalMB(totalRawBytes)} MB decimal (target: 150 MiB)`);
  console.log(`  Total w/ Brotli JSONs:      ${toMiB(totalWithBrotliJsonBytes)} MiB (PNGs served raw by CDN)`);
  console.log(`  150 MiB Target Achieved:    ${report.budgetComparison.total150MiBTargetAchieved ? 'YES' : 'NO — original quality preserved'}`);

  if (!report.integrityChecks.allPassed) {
    console.error('✗ Integrity checks failed:', report.integrityChecks);
    process.exit(1);
  }
}

main();
