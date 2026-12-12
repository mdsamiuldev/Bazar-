import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import Tesseract from 'tesseract.js';
import type { OcrLanguage } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractionResult {
  text: string;
  method: 'pdf-text' | 'pdf-ocr' | 'image-ocr';
  pageCount: number;
}

interface TextCell {
  x: number;
  y: number;
  str: string;
  width: number;
}

function reconstructPageRows(items: unknown[]): string {
  const cells: TextCell[] = [];

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as { str?: string; transform?: number[]; width?: number };
    if (!item.str || !item.str.trim() || !Array.isArray(item.transform)) continue;

    cells.push({
      x: item.transform[4] ?? 0,
      y: item.transform[5] ?? 0,
      str: item.str,
      width: item.width ?? 0,
    });
  }

  if (cells.length === 0) return '';

  // Sort top-to-bottom (descending Y in PDF coordinate space)
  cells.sort((a, b) => b.y - a.y || a.x - b.x);

  const rows: TextCell[][] = [];
  const Y_TOLERANCE = 4.5;

  for (const cell of cells) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(lastRow[0].y - cell.y) <= Y_TOLERANCE) {
      lastRow.push(cell);
    } else {
      rows.push([cell]);
    }
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      let line = '';
      for (let i = 0; i < row.length; i++) {
        const cur = row[i];
        if (i === 0) {
          line = cur.str;
          continue;
        }
        const prev = row[i - 1];
        const gap = cur.x - (prev.x + prev.width);
        line += gap > 14 ? '  |  ' + cur.str : gap > 2 ? ' ' + cur.str : cur.str;
      }
      return line.trim();
    })
    .filter(Boolean)
    .join('\n');
}

async function runOcrOnImage(
  image: Tesseract.ImageLike,
  lang: OcrLanguage,
  onProgress: (percent: number) => void
): Promise<string> {
  const worker = await Tesseract.createWorker(lang, 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
        onProgress(Math.min(98, Math.round(15 + msg.progress * 83)));
      }
    },
  });

  try {
    await worker.setParameters({
      preserve_interword_spaces: '1',
    });
    const { data } = await worker.recognize(image);
    return (data.text || '').trim();
  } finally {
    await worker.terminate();
  }
}

export async function extractFileText(
  file: File,
  ocrLang: OcrLanguage,
  onProgress: (percent: number) => void
): Promise<ExtractionResult> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!isPdf) {
    onProgress(10);
    const text = await runOcrOnImage(file, ocrLang, onProgress);
    onProgress(100);
    return {
      text,
      method: 'image-ocr',
      pageCount: 1,
    };
  }

  onProgress(8);
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const pageTexts: string[] = [];
  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const rowText = reconstructPageRows(content.items);
    if (rowText) {
      pageTexts.push(rowText);
    }
    onProgress(Math.round(10 + (p / pageCount) * 45));
  }

  const combinedText = pageTexts.join('\n').trim();
  const nonWsCount = combinedText.replace(/\s+/g, '').length;

  // If digital text exists (at least ~15 chars per page), return immediately
  if (nonWsCount >= Math.max(15, pageCount * 12)) {
    onProgress(100);
    return {
      text: combinedText,
      method: 'pdf-text',
      pageCount,
    };
  }

  // Fallback: Scanned PDF -> render pages to canvas and OCR with Tesseract.js
  const ocrPages: string[] = [];
  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const basePct = 50 + ((p - 1) / pageCount) * 48;
    const spanPct = 48 / pageCount;

    const pageOcrText = await runOcrOnImage(canvas, ocrLang, (subPct) => {
      onProgress(Math.min(99, Math.round(basePct + (subPct / 100) * spanPct)));
    });

    if (pageOcrText) {
      ocrPages.push(pageOcrText);
    }
  }

  onProgress(100);
  return {
    text: ocrPages.join('\n'),
    method: 'pdf-ocr',
    pageCount,
  };
}
