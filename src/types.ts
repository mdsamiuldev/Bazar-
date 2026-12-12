export type Provider = 'bkash' | 'nagad';

export type OcrLanguage = 'eng' | 'eng+ben';

export type InputMode = 'auto' | 'separate';

export interface ImportedFileItem {
  id: string;
  name: string;
  size: number;
  kind: 'pdf' | 'image';
  status: 'pending' | 'processing' | 'done' | 'error';
  progress: number;
  method?: 'pdf-text' | 'pdf-ocr' | 'image-ocr';
  pageCount?: number;
  extractedText: string;
  error?: string;
}

export interface ExtractedRecord {
  key: string; // `${phone}:${providerHint ?? 'unknown'}`
  phone: string;
  amount: number;
  commission: number;
  occurrences: number;
  providerHint?: Provider;
  sources: string[];
  rawSnippets: string[];
}

export interface ParsedInputEntry {
  phone: string;
  explicitProvider?: Provider;
}

export interface ParsedInputNumbers {
  mode: InputMode;
  bkash: string[];
  nagad: string[];
  autoEntries: ParsedInputEntry[];
  bkashRawCount: number;
  nagadRawCount: number;
  autoTotalCount: number;
}

export interface MatchedRow {
  phone: string;
  provider: Provider;
  amount: number;
  commission: number;
  occurrences: number;
  sources: string[];
  rawSnippets: string[];
  isManualOverride?: boolean;
}

export interface ManualOverride {
  amount: number;
  commission: number;
}

export interface ReconciliationTotals {
  bkashCount: number;
  bkashAmount: number;
  bkashCommission: number;
  nagadCount: number;
  nagadAmount: number;
  nagadCommission: number;
  grandMatchedCount: number;
  grandAmount: number;
  grandCommission: number;
}

export interface ReconciliationResult {
  bkashMatched: MatchedRow[];
  nagadMatched: MatchedRow[];
  bkashUnmatchedInList: string[];
  nagadUnmatchedInList: string[];
  autoUnmatchedInList: string[];
  autoUnclassified: string[];
  unmatchedInDocs: ExtractedRecord[];
  totals: ReconciliationTotals;
}
