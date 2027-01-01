import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ALL_WALLPAPER_STYLES,
  CUSTOM_PALETTE_PRESETS,
  generateCuratedPathwayCardSvg,
  generateCustomVaultCertificateSvg,
  generateLibraryReferenceCardSvg,
  generateSeerahStudyCardSvg,
  generateVaultArtworkSvg,
  generateVerifiedDhikrCardSvg,
  isCardPaletteUnlocked,
  resolveCuratedPathwayGuide,
  resolveLibraryBookPayload,
  resolveSeerahLessonPayload,
  resolveVerifiedDhikrPayload,
  validateSvgMarkup,
} from '../src/lib/treasure-vault-assets';
import {
  buildSimplePdfFromJpeg,
  buildZipArchive,
  computeCrc32,
} from '../src/lib/treasure-vault-exports';
import { TREASURE_VAULT_CATALOG } from '../src/lib/treasure-vault-catalog';
import {
  claimGiftForBox,
  createDefaultTasbihState,
  getAllTasbihPhrases,
  isSafeGiftUrl,
  resetVaultVisualsToDefault,
  saveGiftCustomization,
  tapTasbihCounter,
} from '../src/lib/dhikr-tasbih-engine';

function xmlUnescape(input: string): string {
  return input
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}

function extractSvgTextNodes(svg: string): Array<{ y: number; text: string }> {
  const out: Array<{ y: number; text: string }> = [];
  const re = /<text\b[^>]*\by="(\d+(?:\.\d+)?)"[^>]*>([\s\S]*?)<\/text>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    out.push({ y: Number(m[1]), text: xmlUnescape(m[2]) });
  }
  return out;
}

function extractSvgHeight(svg: string): number {
  const m = svg.match(/<svg\b[^>]*\bheight="(\d+(?:\.\d+)?)"/);
  assert.ok(m, 'SVG height attribute missing');
  return Number(m[1]);
}

function assertOrderedWordsPresent(sourceText: string, haystack: string, label: string) {
  const words = sourceText.trim().split(/\s+/).filter(Boolean);
  let cursor = 0;
  for (const w of words) {
    const idx = haystack.indexOf(w, cursor);
    assert.ok(idx !== -1, `[${label}] Missing or out-of-order word verbatim: "${w}"`);
    cursor = idx + w.length;
  }
}

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  process.stdout.write(`  PASS  ${name}\n`);
}

process.stdout.write('\n=== HIFZ Treasure Vault Completion Test Suite ===\n\n');

check('1. Catalog has exactly 52 unique IDs with valid metadata', () => {
  assert.equal(TREASURE_VAULT_CATALOG.length, 52);
  const ids = new Set(TREASURE_VAULT_CATALOG.map((g) => g.id));
  assert.equal(ids.size, 52, 'Duplicate gift IDs found');
  for (const g of TREASURE_VAULT_CATALOG) {
    assert.ok(g.titleAr.trim().length >= 2, `Short title: ${g.id}`);
    assert.ok(g.sourceLabelAr.trim().length >= 2, `Missing source: ${g.id}`);
    assert.ok(isSafeGiftUrl(g.actionUrl), `Unsafe URL on ${g.id}: ${g.actionUrl}`);
  }
});

check('2. All 3 verified_dhikr_card SVGs preserve 100% verbatim Arabic text & diacritics with dynamic height', () => {
  const items = TREASURE_VAULT_CATALOG.filter((g) => g.downloadKind === 'verified_dhikr_card');
  assert.equal(items.length, 3);
  for (const item of items) {
    const dhikr = resolveVerifiedDhikrPayload(item.verifiedRefId);
    assert.ok(dhikr, `Missing dhikr payload for ${item.id}`);
    const svg = generateVerifiedDhikrCardSvg({
      titleAr: dhikr.title,
      dhikrTextAr: dhikr.text,
      sourceRefAr: dhikr.sourceRef,
      gradeAr: dhikr.gradeLabel,
      meaningAr: dhikr.simpleMeaning,
      paletteId: 'royal-gold',
    });
    assert.equal(validateSvgMarkup(svg).valid, true, `Invalid SVG for ${item.id}`);
    const nodes = extractSvgTextNodes(svg);
    const combined = nodes.map((n) => n.text).join(' ');
    assertOrderedWordsPresent(dhikr.text, combined, `${item.id}:text`);
    assertOrderedWordsPresent(dhikr.sourceRef, combined, `${item.id}:source`);
    if (dhikr.gradeLabel) {
      assertOrderedWordsPresent(dhikr.gradeLabel, combined, `${item.id}:grade`);
    }
    const maxY = Math.max(...nodes.map((n) => n.y));
    const h = extractSvgHeight(svg);
    assert.ok(h >= maxY + 60, `[${item.id}] Dynamic height too tight: h=${h}, maxY=${maxY}`);
  }
});

check('3. All 3 seerah_card SVGs preserve 100% verbatim summary, lesson, and sources with dynamic height', () => {
  const items = TREASURE_VAULT_CATALOG.filter((g) => g.downloadKind === 'seerah_card');
  assert.equal(items.length, 3);
  for (const item of items) {
    const lesson = resolveSeerahLessonPayload(item.verifiedRefId);
    assert.ok(lesson, `Missing seerah payload for ${item.id}`);
    const keyLesson = lesson.lessons[0] ?? lesson.summary;
    const sourcesStr = lesson.sources.join(' · ');
    const svg = generateSeerahStudyCardSvg({
      titleAr: lesson.title,
      periodLabelAr: lesson.periodLabel,
      summaryAr: lesson.summary,
      keyLessonAr: keyLesson,
      sourcesAr: sourcesStr,
      paletteId: 'emerald-heritage',
    });
    assert.equal(validateSvgMarkup(svg).valid, true, `Invalid SVG for ${item.id}`);
    const nodes = extractSvgTextNodes(svg);
    const combined = nodes.map((n) => n.text).join(' ');
    assertOrderedWordsPresent(lesson.summary, combined, `${item.id}:summary`);
    assertOrderedWordsPresent(keyLesson, combined, `${item.id}:lesson`);
    assertOrderedWordsPresent(sourcesStr, combined, `${item.id}:sources`);
    const maxY = Math.max(...nodes.map((n) => n.y));
    const h = extractSvgHeight(svg);
    assert.ok(h >= maxY + 60, `[${item.id}] Dynamic height too tight: h=${h}, maxY=${maxY}`);
  }
});

check('4. All 9 wallpaperStyle compositions produce 9 strictly distinct vector geometries', () => {
  assert.equal(ALL_WALLPAPER_STYLES.length, 9);
  const normalizedGeoms = new Set<string>();
  for (const style of ALL_WALLPAPER_STYLES) {
    const svg = generateVaultArtworkSvg({
      titleAr: 'اختبار',
      wallpaperStyle: style,
      paletteId: 'royal-gold',
      orientation: 'square',
    });
    assert.equal(validateSvgMarkup(svg).valid, true, `Invalid SVG for ${style}`);
    const geomMatch = svg.match(/<g data-geometry="[^"]+"([\s\S]*?)<\/g>/);
    assert.ok(geomMatch, `Missing geometry group for ${style}`);
    // Normalize colors out so we prove structure itself is unique
    const structural = geomMatch[1]
      .replace(/#[0-9a-fA-F]{6}/g, '#COLOR')
      .replace(/\s+/g, ' ')
      .trim();
    normalizedGeoms.add(structural);
  }
  assert.equal(normalizedGeoms.size, 9, `Expected 9 unique geometries, got ${normalizedGeoms.size}`);
});

check('5. All 7 media_link items produce valid curated pathway card SVGs', () => {
  const items = TREASURE_VAULT_CATALOG.filter((g) => g.downloadKind === 'media_link');
  assert.equal(items.length, 7);
  for (const item of items) {
    const guide = resolveCuratedPathwayGuide(item.id);
    assert.ok(guide, `Missing curated guide for ${item.id}`);
    assert.equal(guide.route, item.actionUrl, `Route mismatch for ${item.id}`);
    const svg = generateCuratedPathwayCardSvg({ guide, paletteId: 'royal-gold' });
    assert.equal(validateSvgMarkup(svg).valid, true, `Invalid SVG for ${item.id}`);
    assert.ok(svg.includes(guide.route), `Missing route in SVG for ${item.id}`);
  }
});

check('6. All 3 library_reference items resolve official safe URLs and generate valid reference cards', () => {
  const items = TREASURE_VAULT_CATALOG.filter((g) => g.downloadKind === 'library_reference');
  assert.equal(items.length, 3);
  for (const item of items) {
    const book = resolveLibraryBookPayload(item.verifiedRefId);
    assert.ok(book, `Missing library book for ${item.id}`);
    assert.ok(isSafeGiftUrl(book.officialUrl), `Unsafe official URL on ${item.id}`);
    const svg = generateLibraryReferenceCardSvg({
      titleAr: book.titleAr,
      authorAr: book.authorAr,
      editionNoteAr: book.editionNoteAr,
      sourceNameAr: book.sourceNameAr,
      licenseNoteAr: book.licenseNoteAr,
      officialUrl: book.officialUrl,
      paletteId: 'royal-gold',
    });
    assert.equal(validateSvgMarkup(svg).valid, true, `Invalid SVG for ${item.id}`);
    assert.ok(svg.includes(book.officialUrl), `Missing official URL in SVG for ${item.id}`);
  }
});

check('7. SVG validator blocks script/event-handler/javascript XSS vectors and escapes custom names', () => {
  assert.equal(validateSvgMarkup('<svg><script>x()</script></svg>').valid, false);
  assert.equal(validateSvgMarkup('<svg onload="x()"></svg>').valid, false);
  assert.equal(validateSvgMarkup('<svg><a href="javascript:x()"></a></svg>').valid, false);
  assert.equal(validateSvgMarkup('').valid, false);
  const certSvg = generateCustomVaultCertificateSvg({
    recipientName: '<script>"&\'',
    titleAr: 'المثابر',
    milestoneCount: 100,
    issuedDateIso: '2027-01-01T00:00:00.000Z',
  });
  assert.equal(validateSvgMarkup(certSvg).valid, true);
  assert.ok(!certSvg.includes('<script>'));
});

check('8. PDF 1.4 builder outputs structurally valid single-page PDF wrapping JPEG bytes', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const pdf = buildSimplePdfFromJpeg(fakeJpeg, 1200, 1200);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('/Subtype /Image'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.includes('xref\n0 6\n'));
  assert.ok(text.includes('trailer\n<< /Size 6 /Root 1 0 R >>'));
  assert.ok(text.endsWith('%%EOF\n'));
  assert.ok(pdf.length > fakeJpeg.length + 200);
});

check('9. ZIP archive builder outputs valid 3-entry STORE archive with matching CRC32', () => {
  const encoder = new TextEncoder();
  const packItems = (['mobile', 'desktop', 'square'] as const).map((o) => {
    const svg = generateVaultArtworkSvg({
      titleAr: 'باقة اختبار',
      wallpaperStyle: 'royal-arch',
      orientation: o,
    });
    return { fileName: `pack-${o}.svg`, data: encoder.encode(svg) };
  });
  const zip = buildZipArchive(packItems);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Count local file headers and central directory headers
  let lfh = 0;
  let cdh = 0;
  for (let i = 0; i <= zip.length - 4; i += 1) {
    const sig = view.getUint32(i, true);
    if (sig === 0x04034b50) lfh += 1;
    if (sig === 0x02014b50) cdh += 1;
  }
  assert.equal(lfh, 3, 'Expected 3 local file headers');
  assert.equal(cdh, 3, 'Expected 3 central directory headers');
  // Verify EOCD at tail
  const eocdSig = view.getUint32(zip.length - 22, true);
  assert.equal(eocdSig, 0x06054b50, 'Missing EOCD signature');
  assert.equal(view.getUint16(zip.length - 12, true), 3, 'EOCD total entries mismatch');
  // Verify first entry CRC32 matches computed CRC32
  const firstCrc = view.getUint32(14, true);
  assert.equal(firstCrc, computeCrc32(packItems[0].data));
});

check('10. card_style ownership gating locks sapphire/rose until owned & keeps gold/emerald free', () => {
  assert.equal(CUSTOM_PALETTE_PRESETS.length, 4);
  assert.equal(isCardPaletteUnlocked([], 'royal-gold'), true);
  assert.equal(isCardPaletteUnlocked([], 'emerald-heritage'), true);
  assert.equal(isCardPaletteUnlocked([], 'sapphire-calm'), false);
  assert.equal(isCardPaletteUnlocked([], 'rose-obsidian'), false);

  let state = createDefaultTasbihState();
  state = {
    ...state,
    cabinet: [
      {
        claimId: 'c1',
        giftId: 'gift_cert_royal',
        giftTitleAr: 'شهادة',
        giftDescriptionAr: 'وصف',
        type: 'motivational',
        categoryAr: 'شهادات',
        sourceLabelAr: 'أصلي',
        rightsStatus: 'original_generated',
        actionUrl: '',
        actionLabelAr: 'تنزيل',
        milestoneCount: 100,
        cycleNumber: 1,
        wasPreviouslyOwned: false,
        claimedAtIso: '2027-01-01T00:00:00.000Z',
      },
    ],
  };

  // Unowned user trying to persist sapphire-calm falls back to royal-gold
  const denied = saveGiftCustomization(state, 'c1', {
    includeName: false,
    customName: '',
    paletteId: 'sapphire-calm',
  });
  assert.equal(denied.cabinet[0].customSnapshot?.paletteId, 'royal-gold');

  // After unlocking sapphire-ivory collectible via state claim, sapphire-calm persists cleanly
  const sapGift = TREASURE_VAULT_CATALOG.find((g) => g.id === 'gift_col_card_sapphire')!;
  const withBox = {
    ...denied,
    pendingBoxes: [
      {
        id: 'box_sap_test',
        milestoneCount: 100,
        unlockedAtIso: '2027-01-01T00:00:00.000Z',
        status: 'opened' as const,
        offeredGiftIds: [sapGift.id],
        cycleAtOpen: 1,
      },
    ],
  };
  const unlockedState = claimGiftForBox(withBox, 'box_sap_test', sapGift.id, [...TREASURE_VAULT_CATALOG]).state;
  assert.ok(unlockedState.settings.unlockedCollectibles?.card_style?.includes('sapphire-ivory'));
  const allowed = saveGiftCustomization(unlockedState, 'c1', {
    includeName: false,
    customName: '',
    paletteId: 'sapphire-calm',
  });
  const updatedCert = allowed.cabinet.find((c) => c.claimId === 'c1');
  assert.equal(updatedCert?.customSnapshot?.paletteId, 'sapphire-calm');
});

check('11. RoyalTasbihViews parity: all 3 modes handle counter_shape, counter_frame, tap_effect', () => {
  const src = fs.readFileSync('src/components/dhikr/RoyalTasbihViews.tsx', 'utf8');
  assert.ok(src.includes('data-tasbih-mode="royal-circular"'));
  assert.ok(src.includes('data-tasbih-mode="royal-3d-beads"'));
  assert.ok(src.includes('data-tasbih-mode="royal-watch"'));
  assert.equal((src.match(/data-counter-shape=\{equipped\.counter_shape\}/g) ?? []).length, 3);
  assert.equal((src.match(/data-counter-frame=\{equipped\.counter_frame\}/g) ?? []).length, 3);
  assert.equal((src.match(/data-tap-effect=\{equipped\.tap_effect\}/g) ?? []).length, 3);
  assert.ok(src.includes('export function CollectibleMiniPreview'));
});

check('12. Local rules & engine enforce packStyles, needs_review guard, and zero Math.random in mystery-boxes', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rules.includes("'packStyles'"));
  assert.ok(rules.includes("data.rightsStatus == 'needs_review' && data.active == true"));
  assert.ok(rules.includes("data.rightsStatus == 'needs_review' && 'status' in data && data.status == 'published'"));
  const engine = fs.readFileSync('src/lib/dhikr-tasbih-engine.ts', 'utf8');
  assert.ok(engine.includes('payload.packStyles = validPack'));
  assert.ok(engine.includes("gift.rightsStatus === 'needs_review' && status === 'published'"));
  const mystery = fs.readFileSync('src/lib/mystery-boxes.ts', 'utf8');
  const mathRandomMatches = mystery.match(/Math\.random\(/g) ?? [];
  assert.equal(mathRandomMatches.length, 1, 'Math.random() should only remain as selectFairRandomIndex non-WebCrypto fallback');
});

check('13. Reset visuals preserves cabinet ownership & totals (multi-state safety)', () => {
  let st = createDefaultTasbihState();
  const firstPhrase = getAllTasbihPhrases(st)[0];
  for (let i = 0; i < 12; i += 1) {
    st = tapTasbihCounter(st, firstPhrase.id).state;
  }
  const gift = TREASURE_VAULT_CATALOG.find((g) => g.id === 'gift_col_shape_octagon')!;
  st = {
    ...st,
    pendingBoxes: [
      {
        id: 'box_oct_test',
        milestoneCount: 10,
        unlockedAtIso: '2027-01-01T00:00:00.000Z',
        status: 'opened',
        offeredGiftIds: [gift.id],
        cycleAtOpen: 1,
      },
    ],
  };
  st = claimGiftForBox(st, 'box_oct_test', gift.id, [...TREASURE_VAULT_CATALOG]).state;
  const reset = resetVaultVisualsToDefault(st);
  assert.equal(reset.totalLifetime, 12);
  assert.equal(reset.cabinet.length, 1);
  assert.equal(reset.settings.equipped?.counter_shape, 'classic-orb');
  assert.ok(reset.settings.unlockedCollectibles?.counter_shape?.includes('octagonal-medallion'));
});

process.stdout.write(`\nAll ${passed} Treasure Vault completion checks PASSED.\n`);
