import type {
  ExtractedRecord,
  ImportedFileItem,
  InputMode,
  ManualOverride,
  MatchedRow,
  ParsedInputNumbers,
  Provider,
  ReconciliationResult,
} from '../types';

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toEnglishDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BENGALI_DIGITS[ch] ?? ch);
}

export function formatBDT(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function normalizeBdPhone(raw: string): string | null {
  const eng = toEnglishDigits(raw);
  // Keep only digits and plus to normalize
  const digits = eng.replace(/[^\d]/g, '');

  // Handle +8801XXXXXXXXX or 8801XXXXXXXXX (13 digits)
  if (digits.length === 13 && digits.startsWith('8801') && /^8801[3-9]\d{8}$/.test(digits)) {
    return digits.slice(2);
  }
  // Standard 11-digit BD mobile: 01XXXXXXXXX
  if (digits.length === 11 && /^01[3-9]\d{8}$/.test(digits)) {
    return digits;
  }
  // Missing leading zero (10 digits): 1XXXXXXXXX
  if (digits.length === 10 && /^1[3-9]\d{8}$/.test(digits)) {
    return '0' + digits;
  }
  return null;
}

const PHONE_IN_TEXT_REGEX = /(?:\+?88)?0?1[3-9][\d\s\-]{8,12}/g;

export function extractAllPhonesFromLine(line: string): string[] {
  const eng = toEnglishDigits(line);
  const matches = eng.match(PHONE_IN_TEXT_REGEX);
  if (!matches) return [];

  const found: string[] = [];
  for (const m of matches) {
    const clean = normalizeBdPhone(m);
    if (clean && !found.includes(clean)) {
      found.push(clean);
    }
  }
  return found;
}

function detectProviderInText(text: string): Provider | undefined {
  const lower = text.toLowerCase();
  const hasBkash = /bkash|b-kash|বিকাশ/.test(lower);
  const hasNagad = /nagad|নগদ/.test(lower);
  if (hasBkash && !hasNagad) return 'bkash';
  if (hasNagad && !hasBkash) return 'nagad';
  return undefined;
}

export function parsePastedNumbers(
  mode: InputMode,
  bkashText: string,
  nagadText: string,
  autoText: string,
  docRecords: ExtractedRecord[]
): ParsedInputNumbers {
  if (mode === 'separate') {
    const bkashSet = new Set<string>();
    const nagadSet = new Set<string>();
    let bkashRawCount = 0;
    let nagadRawCount = 0;

    for (const line of bkashText.split(/[\n,;]+/)) {
      const phones = extractAllPhonesFromLine(line);
      for (const p of phones) {
        bkashRawCount++;
        bkashSet.add(p);
      }
    }

    for (const line of nagadText.split(/[\n,;]+/)) {
      const phones = extractAllPhonesFromLine(line);
      for (const p of phones) {
        nagadRawCount++;
        nagadSet.add(p);
      }
    }

    return {
      bkash: Array.from(bkashSet),
      nagad: Array.from(nagadSet),
      bkashRawCount,
      nagadRawCount,
      autoUnclassified: [],
    };
  }

  // Auto-detect mode
  const docHintMap = new Map<string, Provider>();
  for (const rec of docRecords) {
    if (rec.providerHint) {
      docHintMap.set(rec.phone, rec.providerHint);
    }
  }

  const bkashSet = new Set<string>();
  const nagadSet = new Set<string>();
  const unclassifiedSet = new Set<string>();
  let currentSectionProvider: Provider | undefined;

  for (const rawLine of autoText.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const lineProvider = detectProviderInText(line);
    const phones = extractAllPhonesFromLine(line);

    // Header line like "bKash:" or "নগদ তালিকা" with no phone numbers sets section context
    if (phones.length === 0 && lineProvider) {
      currentSectionProvider = lineProvider;
      continue;
    }

    for (const phone of phones) {
      const target = lineProvider ?? currentSectionProvider ?? docHintMap.get(phone);
      if (target === 'bkash') {
        bkashSet.add(phone);
      } else if (target === 'nagad') {
        nagadSet.add(phone);
      } else {
        unclassifiedSet.add(phone);
      }
    }
  }

  return {
    bkash: Array.from(bkashSet),
    nagad: Array.from(nagadSet),
    bkashRawCount: bkashSet.size,
    nagadRawCount: nagadSet.size,
    autoUnclassified: Array.from(unclassifiedSet),
  };
}

function parseNumericToken(token: string): number | null {
  const cleaned = token.replace(/,/g, '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const val = Number.parseFloat(cleaned);
  if (!Number.isFinite(val)) return null;
  return val;
}

function extractAmountsFromLine(
  rawLine: string,
  phonesOnLine: string[],
  fallbackCommissionPct: number
): { amount: number; commission: number } {
  let working = toEnglishDigits(rawLine);

  // Strip detected phone numbers (and any +88 prefix) so they aren't parsed as amounts
  for (const phone of phonesOnLine) {
    const escaped = phone.slice(1); // 1XXXXXXXXX
    working = working.replace(new RegExp(`(?:\\+?88)?0?${escaped.split('').join('[\\s\\-]*')}`, 'g'), ' ');
  }

  // Strip date patterns (DD/MM/YYYY, YYYY-MM-DD, DD-MM-YY) & timestamps (HH:MM:SS)
  working = working.replace(/\b\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/g, ' ');
  working = working.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ');

  // Strip serial indices at very start of line like "1." or "01)" or "12 |"
  working = working.replace(/^\s*\d{1,3}\s*[.)]\s+/, ' ');

  // Check explicit labeled commission & amount
  const commLabelMatch = working.match(
    /(?:comm(?:ission)?|কমিশন|profit|fee|লাভ)\s*[:=\-]?\s*(?:tk|bdt|৳|টাকা)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  const amtLabelMatch = working.match(
    /(?:amt|amount|trx|total|cash|লেনদেন|টাকা|মোট)\s*[:=\-]?\s*(?:tk|bdt|৳|টাকা)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );

  if (amtLabelMatch || commLabelMatch) {
    const amount = amtLabelMatch ? parseNumericToken(amtLabelMatch[1]) ?? 0 : 0;
    let commission = commLabelMatch ? parseNumericToken(commLabelMatch[1]) ?? 0 : 0;

    // If only commission was labeled, grab the largest remaining number as amount
    if (!amtLabelMatch) {
      const nums = extractPlainNumbers(working).filter((n) => n !== commission);
      const bestAmt = nums.length > 0 ? Math.max(...nums) : 0;
      return {
        amount: bestAmt,
        commission,
      };
    }

    if (!commLabelMatch && fallbackCommissionPct > 0 && amount > 0) {
      commission = Number(((amount * fallbackCommissionPct) / 100).toFixed(2));
    }

    return { amount, commission };
  }

  // Positional/column extraction
  const nums = extractPlainNumbers(working);
  if (nums.length === 0) {
    return { amount: 0, commission: 0 };
  }

  if (nums.length === 1) {
    const amount = nums[0];
    const commission =
      fallbackCommissionPct > 0
        ? Number(((amount * fallbackCommissionPct) / 100).toFixed(2))
        : 0;
    return { amount, commission };
  }

  // If 2 or more numbers exist (e.g. [Serial, Amount, Commission] or [Amount, Commission])
  // Filter out tiny serial numbers (1..200) if there are 3+ numbers and first is small integer
  let candidates = [...nums];
  if (candidates.length >= 3 && Number.isInteger(candidates[0]) && candidates[0] <= 500 && candidates[1] > candidates[0]) {
    candidates = candidates.slice(1);
  }

  if (candidates.length === 1) {
    const amount = candidates[0];
    const commission =
      fallbackCommissionPct > 0
        ? Number(((amount * fallbackCommissionPct) / 100).toFixed(2))
        : 0;
    return { amount, commission };
  }

  // Typically Transaction Amount is the larger number and Commission is the smaller number
  const first = candidates[0];
  const second = candidates[1];

  if (first >= second) {
    return { amount: first, commission: second };
  }
  return { amount: second, commission: first };
}

function extractPlainNumbers(text: string): number[] {
  // Remove alphanumeric IDs like TrxID A1B2C3D4
  const cleaned = text.replace(/\b[A-Za-z]+\d+[A-Za-z0-9]*\b/g, ' ').replace(/\b\d+[A-Za-z]+[A-Za-z0-9]*\b/g, ' ');
  const matches = cleaned.match(/\b\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?\b|\b\d+(?:\.\d{1,2})?\b/g);
  if (!matches) return [];

  const result: number[] = [];
  for (const m of matches) {
    const parsed = parseNumericToken(m);
    if (parsed !== null) {
      result.push(parsed);
    }
  }
  return result;
}

export function extractRecordsFromFiles(
  files: ImportedFileItem[],
  fallbackCommissionPct: number
): ExtractedRecord[] {
  const map = new Map<string, ExtractedRecord>();

  for (const file of files) {
    if (!file.extractedText.trim()) continue;

    const fileHint = detectProviderInText(file.name);
    let sectionHint: Provider | undefined = fileHint;

    const lines = file.extractedText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const lineHint = detectProviderInText(line);
      const phones = extractAllPhonesFromLine(line);

      if (phones.length === 0) {
        if (lineHint) sectionHint = lineHint;
        continue;
      }

      // If phone line itself has no numbers, peek at the next line in case OCR wrapped amount onto next line
      let combinedLine = line;
      let { amount, commission } = extractAmountsFromLine(line, phones, fallbackCommissionPct);
      if (amount === 0 && commission === 0 && i + 1 < lines.length) {
        const nextLine = lines[i + 1].trim();
        const nextPhones = extractAllPhonesFromLine(nextLine);
        if (nextPhones.length === 0 && nextLine) {
          const nextParsed = extractAmountsFromLine(nextLine, [], fallbackCommissionPct);
          if (nextParsed.amount > 0 || nextParsed.commission > 0) {
            amount = nextParsed.amount;
            commission = nextParsed.commission;
            combinedLine = `${line} ${nextLine}`;
          }
        }
      }

      const effectiveHint = lineHint ?? sectionHint;

      for (const phone of phones) {
        const existing = map.get(phone);
        if (existing) {
          existing.amount = Number((existing.amount + amount).toFixed(2));
          existing.commission = Number((existing.commission + commission).toFixed(2));
          existing.occurrences += 1;
          if (!existing.providerHint && effectiveHint) {
            existing.providerHint = effectiveHint;
          }
          if (!existing.sources.includes(file.name)) {
            existing.sources.push(file.name);
          }
          if (existing.rawSnippets.length < 5) {
            existing.rawSnippets.push(combinedLine);
          }
        } else {
          map.set(phone, {
            phone,
            amount: Number(amount.toFixed(2)),
            commission: Number(commission.toFixed(2)),
            occurrences: 1,
            providerHint: effectiveHint,
            sources: [file.name],
            rawSnippets: [combinedLine],
          });
        }
      }
    }
  }

  return Array.from(map.values());
}

export function reconcileRecords(
  parsedInputs: ParsedInputNumbers,
  docRecords: ExtractedRecord[],
  overrides: Record<string, ManualOverride>
): ReconciliationResult {
  const docMap = new Map<string, ExtractedRecord>();
  for (const rec of docRecords) {
    docMap.set(rec.phone, rec);
  }

  const matchedPhones = new Set<string>();
  const bkashMatched: MatchedRow[] = [];
  const nagadMatched: MatchedRow[] = [];
  const bkashUnmatchedInList: string[] = [];
  const nagadUnmatchedInList: string[] = [];

  for (const phone of parsedInputs.bkash) {
    const rec = docMap.get(phone);
    if (rec) {
      matchedPhones.add(phone);
      const override = overrides[`bkash:${phone}`];
      bkashMatched.push({
        phone,
        provider: 'bkash',
        amount: override ? override.amount : rec.amount,
        commission: override ? override.commission : rec.commission,
        occurrences: rec.occurrences,
        sources: rec.sources,
        rawSnippets: rec.rawSnippets,
        isManualOverride: Boolean(override),
      });
    } else {
      bkashUnmatchedInList.push(phone);
    }
  }

  for (const phone of parsedInputs.nagad) {
    const rec = docMap.get(phone);
    if (rec) {
      matchedPhones.add(phone);
      const override = overrides[`nagad:${phone}`];
      nagadMatched.push({
        phone,
        provider: 'nagad',
        amount: override ? override.amount : rec.amount,
        commission: override ? override.commission : rec.commission,
        occurrences: rec.occurrences,
        sources: rec.sources,
        rawSnippets: rec.rawSnippets,
        isManualOverride: Boolean(override),
      });
    } else {
      nagadUnmatchedInList.push(phone);
    }
  }

  const unmatchedInDocs = docRecords.filter((rec) => !matchedPhones.has(rec.phone));

  const bkashAmount = Number(
    bkashMatched.reduce((sum, r) => sum + r.amount, 0).toFixed(2)
  );
  const bkashCommission = Number(
    bkashMatched.reduce((sum, r) => sum + r.commission, 0).toFixed(2)
  );
  const nagadAmount = Number(
    nagadMatched.reduce((sum, r) => sum + r.amount, 0).toFixed(2)
  );
  const nagadCommission = Number(
    nagadMatched.reduce((sum, r) => sum + r.commission, 0).toFixed(2)
  );

  return {
    bkashMatched,
    nagadMatched,
    bkashUnmatchedInList,
    nagadUnmatchedInList,
    unmatchedInDocs,
    totals: {
      bkashCount: bkashMatched.length,
      bkashAmount,
      bkashCommission,
      nagadCount: nagadMatched.length,
      nagadAmount,
      nagadCommission,
      grandMatchedCount: bkashMatched.length + nagadMatched.length,
      grandAmount: Number((bkashAmount + nagadAmount).toFixed(2)),
      grandCommission: Number((bkashCommission + nagadCommission).toFixed(2)),
    },
  };
}
