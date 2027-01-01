import { validateSvgMarkup } from './treasure-vault-assets';

export type VaultExportFormat = 'svg' | 'png' | 'jpg' | 'pdf';

export interface SvgDimensions {
  width: number;
  height: number;
}

export function parseSvgDimensions(svgMarkup: string): SvgDimensions {
  const wMatch = svgMarkup.match(/\bwidth="(\d+(?:\.\d+)?)"/);
  const hMatch = svgMarkup.match(/\bheight="(\d+(?:\.\d+)?)"/);
  const width = Math.max(200, Math.min(4096, Math.round(Number(wMatch?.[1] ?? 1200))));
  const height = Math.max(200, Math.min(4096, Math.round(Number(hMatch?.[1] ?? 1200))));
  return { width, height };
}

export function downloadBlobFile(blob: Blob, fileName: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportSvgMarkupToBlob(svgMarkup: string): Blob {
  const check = validateSvgMarkup(svgMarkup);
  if (!check.valid) {
    throw new Error(check.reason ?? 'ملف SVG غير صالح.');
  }
  return new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
}

async function rasterizeSvgToCanvas(
  svgMarkup: string,
  options: { fillBackgroundHex?: string; maxSidePx?: number } = {},
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const check = validateSvgMarkup(svgMarkup);
  if (!check.valid) {
    throw new Error(check.reason ?? 'ملف SVG غير صالح.');
  }
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('تحويل الصور متاح داخل المتصفح فقط.');
  }

  // Wait for loaded web fonts (e.g., Amiri / IBM Plex Sans Arabic) when online
  if (typeof document.fonts?.ready !== 'undefined') {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1200)),
      ]);
    } catch {
      // Continue gracefully with system Arabic fallback fonts
    }
  }

  const dims = parseSvgDimensions(svgMarkup);
  const maxSide = options.maxSidePx ?? 2400;
  const scale = Math.min(1, maxSide / Math.max(dims.width, dims.height));
  const targetW = Math.max(1, Math.round(dims.width * scale));
  const targetH = Math.max(1, Math.round(dims.height * scale));

  const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('تعذر تحميل الرسم داخل المتصفح.'));
    el.src = svgDataUri;
  });

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم سياق Canvas ثنائي الأبعاد.');
  }

  if (options.fillBackgroundHex) {
    ctx.fillStyle = options.fillBackgroundHex;
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return { canvas, width: targetW, height: targetH };
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('تعذر إنشاء ملف الصورة.'));
        else resolve(blob);
      },
      mime,
      quality,
    );
  });
}

export async function exportSvgToPngBlob(svgMarkup: string): Promise<Blob> {
  const { canvas } = await rasterizeSvgToCanvas(svgMarkup);
  return canvasToBlob(canvas, 'image/png');
}

export async function exportSvgToJpgBlob(
  svgMarkup: string,
  fillBackgroundHex = '#09090B',
  quality = 0.92,
): Promise<Blob> {
  const { canvas } = await rasterizeSvgToCanvas(svgMarkup, { fillBackgroundHex });
  return canvasToBlob(canvas, 'image/jpeg', quality);
}

// ---- Zero-dependency PDF 1.4 Writer (JPEG-in-PDF, pure Uint8Array) ----

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Wraps a JPEG byte array into a standards-compliant PDF 1.4 single-page document.
 * Runs 100% locally offline in both Browser and Node.js with zero external dependencies.
 */
export function buildSimplePdfFromJpeg(
  jpegBytes: Uint8Array,
  pixelWidth: number,
  pixelHeight: number,
): Uint8Array {
  const safeW = Math.max(100, Math.round(pixelWidth));
  const safeH = Math.max(100, Math.round(pixelHeight));
  // Fit neatly onto a proportional PDF page (1 pt = 1/72 inch, scaled around 595pt wide)
  const maxPageSidePt = 842;
  const scale = Math.min(595 / safeW, maxPageSidePt / safeH);
  const pageW = Number((safeW * scale).toFixed(2));
  const pageH = Number((safeH * scale).toFixed(2));

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let cursor = 0;

  const push = (bytes: Uint8Array) => {
    chunks.push(bytes);
    cursor += bytes.length;
  };
  const pushStr = (str: string) => push(asciiBytes(str));

  // Header + binary comment
  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // 1: Catalog
  offsets.push(cursor);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets.push(cursor);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 ${pageW} ${pageH}] /Contents 5 0 R >>\nendobj\n`,
  );

  // 4: Image XObject (DCTDecode = JPEG)
  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${safeW} /Height ${safeH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  push(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Page Content Stream
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(cursor);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // Cross-reference table
  const xrefStart = cursor;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);
  return concatBytes(chunks);
}

export async function exportSvgToPdfBlob(
  svgMarkup: string,
  fillBackgroundHex = '#09090B',
): Promise<Blob> {
  const { canvas, width, height } = await rasterizeSvgToCanvas(svgMarkup, {
    fillBackgroundHex,
    maxSidePx: 2200,
  });
  const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
  const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
  const pdfBytes = buildSimplePdfFromJpeg(jpgBytes, width, height);
  return new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
}

export async function exportSvgAndDownload(
  svgMarkup: string,
  baseFileName: string,
  format: VaultExportFormat,
  bgHex = '#09090B',
): Promise<void> {
  const safeBase = baseFileName.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 80) || 'hifz-treasure';
  if (format === 'svg') {
    downloadBlobFile(exportSvgMarkupToBlob(svgMarkup), `${safeBase}.svg`);
    return;
  }
  if (format === 'png') {
    downloadBlobFile(await exportSvgToPngBlob(svgMarkup), `${safeBase}.png`);
    return;
  }
  if (format === 'jpg') {
    downloadBlobFile(await exportSvgToJpgBlob(svgMarkup, bgHex), `${safeBase}.jpg`);
    return;
  }
  downloadBlobFile(await exportSvgToPdfBlob(svgMarkup, bgHex), `${safeBase}.pdf`);
}

// ---- Zero-dependency CRC32 + STORE ZIP Builder (works in Browser & Node.js) ----

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipArchiveEntry {
  fileName: string;
  data: Uint8Array;
}

function writeU16LE(view: DataView, offset: number, val: number) {
  view.setUint16(offset, val & 0xffff, true);
}
function writeU32LE(view: DataView, offset: number, val: number) {
  view.setUint32(offset, val >>> 0, true);
}

/**
 * Generates a valid uncompressed (STORE, method 0) ZIP archive from binary/UTF-8 entries.
 * Ideal for wallpaper packs (SVG/PNG/JPG) so users download one reliable `.zip` file
 * instead of hitting mobile multi-download blockers.
 */
export function buildZipArchive(entries: readonly ZipArchiveEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const cleanName = entry.fileName.replace(/^[\\/]+/, '').replace(/\.\./g, '_');
    const nameBytes = encoder.encode(cleanName);
    const data = entry.data;
    const crc = computeCrc32(data);

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    writeU32LE(lv, 0, 0x04034b50); // signature
    writeU16LE(lv, 4, 20); // version needed
    writeU16LE(lv, 6, 0x0800); // UTF-8 filename flag
    writeU16LE(lv, 8, 0); // STORE (no compression)
    writeU16LE(lv, 10, 0); // mod time
    writeU16LE(lv, 12, 0x5421); // mod date
    writeU32LE(lv, 14, crc);
    writeU32LE(lv, 18, data.length);
    writeU32LE(lv, 22, data.length);
    writeU16LE(lv, 26, nameBytes.length);
    writeU16LE(lv, 28, 0); // extra length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central Directory Header (46 bytes + name)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    writeU32LE(cv, 0, 0x02014b50); // signature
    writeU16LE(cv, 4, 20); // version made by
    writeU16LE(cv, 6, 20); // version needed
    writeU16LE(cv, 8, 0x0800); // UTF-8 flag
    writeU16LE(cv, 10, 0); // STORE
    writeU16LE(cv, 12, 0); // mod time
    writeU16LE(cv, 14, 0x5421); // mod date
    writeU32LE(cv, 16, crc);
    writeU32LE(cv, 20, data.length);
    writeU32LE(cv, 24, data.length);
    writeU16LE(cv, 28, nameBytes.length);
    writeU16LE(cv, 30, 0); // extra
    writeU16LE(cv, 32, 0); // comment
    writeU16LE(cv, 34, 0); // disk
    writeU16LE(cv, 36, 0); // internal attrs
    writeU32LE(cv, 38, 0); // external attrs
    writeU32LE(cv, 42, localOffset);
    cdHeader.set(nameBytes, 46);

    centralParts.push(cdHeader);
    localOffset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  writeU32LE(ev, 0, 0x06054b50); // EOCD signature
  writeU16LE(ev, 4, 0); // disk number
  writeU16LE(ev, 6, 0); // start disk
  writeU16LE(ev, 8, entries.length);
  writeU16LE(ev, 10, entries.length);
  writeU32LE(ev, 12, centralSize);
  writeU32LE(ev, 16, localOffset);
  writeU16LE(ev, 20, 0); // comment length

  return concatBytes([...localParts, ...centralParts, eocd]);
}

export async function exportWallpaperPackZip(
  items: ReadonlyArray<{ fileNameBase: string; svgMarkup: string }>,
  zipBaseName: string,
  format: 'svg' | 'png' = 'svg',
  onProgress?: (current: number, total: number, label: string) => void,
): Promise<Blob> {
  const encoder = new TextEncoder();
  const entries: ZipArchiveEntry[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    onProgress?.(i + 1, items.length, it.fileNameBase);
    if (format === 'svg') {
      const check = validateSvgMarkup(it.svgMarkup);
      if (!check.valid) throw new Error(check.reason ?? 'ملف SVG غير صالح داخل الباقة.');
      entries.push({
        fileName: `${it.fileNameBase}.svg`,
        data: encoder.encode(it.svgMarkup),
      });
    } else {
      const pngBlob = await exportSvgToPngBlob(it.svgMarkup);
      entries.push({
        fileName: `${it.fileNameBase}.png`,
        data: new Uint8Array(await pngBlob.arrayBuffer()),
      });
    }
  }
  const zipBytes = buildZipArchive(entries);
  const blob = new Blob([zipBytes as BlobPart], { type: 'application/zip' });
  downloadBlobFile(blob, `${zipBaseName.replace(/[^a-zA-Z0-9_-]/g, '-')}-${format}-pack.zip`);
  return blob;
}
