import type {
  ExtractedRecord,
  ImportedFileItem,
  InputMode,
  ManualOverride,
  MatchedRow,
  ParsedInputEntry,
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
  const digits = eng.replace(/[^\d]/g, '');

  if (digits.length === 13 && digits.startsWith('8801') && /^8801[3-9]\d{8}$/.test(digits)) {
    return digits.slice(2);
  }
  if (digits.length === 11 && /^01[3-9]\d{8}$/.test(digits)) {
    return digits;
  }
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

const BKASH_TAG_REGEX =
  /(?<![a-zA-Z])(?:bkash|b-kash|bk)(?![a-zA-Z])|(?:^|[\s\d|,:;\-(\[/])(?:বিকাশ|বিকে)(?=$|[\s\d|,:;\-)\]/])/i;
const NAGAD_TAG_REGEX =
  /(?<![a-zA-Z])(?:nagad|ng)(?![a-zA-Z])|(?:^|[\s\d|,:;\-(\[/])(?:নগদ|এনজি)(?=$|[\s\d|,:;\-)\]/])/i;

export function detectProviderInText(text: string): Provider | undefined {
  const hasBkash = BKASH_TAG_REGEX.test(text);
  const hasNagad = NAGAD_TAG_REGEX.test(text);
  if (hasBkash && !hasNagad) return 'bkash';
  if (hasNagad && !hasBkash) return 'nagad';
  return undefined;
}

export function parsePastedNumbers(
  mode: InputMode,
  bkashText: string,
  nagadText: string,
  autoText: string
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
      mode,
      bkash: Array.from(bkashSet),
      nagad: Array.from(nagadSet),
      autoEntries: [],
      bkashRawCount,
      nagadRawCount,
      autoTotalCount: bkashSet.size + nagadSet.size,
    };
  }

  // Auto mode: supports plain pasted numbers (to be auto-detected from doc BK/NG) OR explicitly tagged lines
  const entryMap = new Map<string, ParsedInputEntry>();
  let currentSectionProvider: Provider | undefined;
  let rawCount = 0;

  for (const rawLine of autoText.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const lineProvider = detectProviderInText(line);
    const phones = extractAllPhonesFromLine(line);

    if (phones.length === 0 && lineProvider) {
      currentSectionProvider = lineProvider;
      continue;
    }

    for (const phone of phones) {
      rawCount++;
      const explicitProvider = lineProvider ?? currentSectionProvider;
      const key = `${phone}:${explicitProvider ?? 'auto'}`;
      if (!entryMap.has(key)) {
        entryMap.set(key, { phone, explicitProvider });
      }
    }
  }

  const autoEntries = Array.from(entryMap.values());
  return {
    mode,
    bkash: [],
    nagad: [],
    autoEntries,
    bkashRawCount: 0,
    nagadRawCount: 0,
    autoTotalCount: rawCount,
  };
}

function parseNumericToken(token: string): number | null {
  const cleaned = token.replace(/,/g, '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const val = Number.parseFloat(cleaned);
  if (!Number.isFinite(val)) return null;
  return val;
}

function extractPlainNumbers(text: string): number[] {
  const cleaned = text
    .replace(/\b[A-Za-z]+\d+[A-Za-z0-9]*\b/g, ' ')
    .replace(/\b\d+[A-Za-z]+[A-Za-z0-9]*\b/g, ' ');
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

function extractAmountsFromLine(
  rawLine: string,
  phonesOnLine: string[],
  fallbackCommissionPct: number
): { amount: number; commission: number } {
  let working = toEnglishDigits(rawLine);

  for (const phone of phonesOnLine) {
    const escaped = phone.slice(1);
    working = working.replace(
      new RegExp(`(?:\\+?88)?0?${escaped.split('').join('[\\s\\-]*')}`, 'g'),
      ' '
    );
  }

  // Strip BK / NG / bKash / Nagad tags so adjacent text doesn't confuse numeric extraction
  working = working
    .replace(/(?<![a-zA-Z])(?:bkash|b-kash|bk|nagad|ng)(?![a-zA-Z])/gi, ' ')
    .replace(/(?:বিকাশ|বিকে|নগদ|এনজি)/g, ' ');

  // Strip dates and timestamps
  working = working.replace(/\b\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/g, ' ');
  working = working.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ');
  working = working.replace(/^\s*\d{1,3}\s*[.)]\s+/, ' ');

  const commLabelMatch = working.match(
    /(?:comm(?:ission)?|কমিশন|profit|fee|লাভ)\s*[:=\-]?\s*(?:tk|bdt|৳|টাকা)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  const amtLabelMatch = working.match(
    /(?:amt|amount|trx|total|cash|লেনদেন|টাকা|মোট)\s*[:=\-]?\s*(?:tk|bdt|৳|টাকা)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );

  if (amtLabelMatch || commLabelMatch) {
    const amount = amtLabelMatch ? parseNumericToken(amtLabelMatch[1]) ?? 0 : 0;
    let commission = commLabelMatch ? parseNumericToken(commLabelMatch[1]) ?? 0 : 0;

    if (!amtLabelMatch) {
      const nums = extractPlainNumbers(working).filter((n) => n !== commission);
      const bestAmt = nums.length > 0 ? Math.max(...nums) : 0;
      return { amount: bestAmt, commission };
    }

    if (!commLabelMatch && fallbackCommissionPct > 0 && amount > 0) {
      commission = Number(((amount * fallbackCommissionPct) / 100).toFixed(2));
    }

    return { amount, commission };
  }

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

  let candidates = [...nums];
  if (
    candidates.length >= 3 &&
    Number.isInteger(candidates[0]) &&
    candidates[0] <= 1000 &&
    candidates[1] > candidates[0]
  ) {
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

  const first = candidates[0];
  const second = candidates[1];

  if (first >= second) {
    return { amount: first, commission: second };
  }
  return { amount: second, commission: first };
}

export function extractRecordsFromFiles(
  files: ImportedFileItem[],
  fallbackCommissionPct: number,
  extraCustomText?: string
): ExtractedRecord[] {
  const map = new Map<string, ExtractedRecord>();

  const sources: { name: string; text: string }[] = files
    .filter((f) => f.extractedText.trim())
    .map((f) => ({ name: f.name, text: f.extractedText }));

  if (extraCustomText && extraCustomText.trim()) {
    sources.push({ name: 'কাস্টম টেক্সট', text: extraCustomText });
  }

  for (const src of sources) {
    const fileHint = detectProviderInText(src.name);
    let sectionHint: Provider | undefined = fileHint;

    const lines = src.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Skip our combined file divider headers if present
      if (/^={2,}\s*\[ফাইল:/.test(line)) {
        const headerHint = detectProviderInText(line);
        sectionHint = headerHint;
        continue;
      }

      const lineHint = detectProviderInText(line);
      const phones = extractAllPhonesFromLine(line);

      if (phones.length === 0) {
        if (lineHint) sectionHint = lineHint;
        continue;
      }

      let combinedLine = line;
      let { amount, commission } = extractAmountsFromLine(
        line,
        phones,
        fallbackCommissionPct
      );
      if (amount === 0 && commission === 0 && i + 1 < lines.length) {
        const nextLine = lines[i + 1].trim();
        const nextPhones = extractAllPhonesFromLine(nextLine);
        if (nextPhones.length === 0 && nextLine) {
          const nextParsed = extractAmountsFromLine(
            nextLine,
            [],
            fallbackCommissionPct
          );
          if (nextParsed.amount > 0 || nextParsed.commission > 0) {
            amount = nextParsed.amount;
            commission = nextParsed.commission;
            combinedLine = `${line} ${nextLine}`;
          }
        }
      }

      const effectiveHint = lineHint ?? sectionHint;

      for (const phone of phones) {
        const recordKey = `${phone}:${effectiveHint ?? 'unknown'}`;
        const existing = map.get(recordKey);
        if (existing) {
          existing.amount = Number((existing.amount + amount).toFixed(2));
          existing.commission = Number((existing.commission + commission).toFixed(2));
          existing.occurrences += 1;
          if (!existing.sources.includes(src.name)) {
            existing.sources.push(src.name);
          }
          if (existing.rawSnippets.length < 5) {
            existing.rawSnippets.push(combinedLine);
          }
        } else {
          map.set(recordKey, {
            key: recordKey,
            phone,
            amount: Number(amount.toFixed(2)),
            commission: Number(commission.toFixed(2)),
            occurrences: 1,
            providerHint: effectiveHint,
            sources: [src.name],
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
  // Group all extracted doc records by phone (a phone may have both a BK record and an NG record!)
  const byPhone = new Map<string, ExtractedRecord[]>();
  for (const rec of docRecords) {
    const list = byPhone.get(rec.phone) ?? [];
    list.push(rec);
    byPhone.set(rec.phone, list);
  }

  const matchedRecordKeys = new Set<string>();
  const bkashMap = new Map<string, MatchedRow>();
  const nagadMap = new Map<string, MatchedRow>();
  const bkashUnmatchedInList: string[] = [];
  const nagadUnmatchedInList: string[] = [];
  const autoUnmatchedInList: string[] = [];
  const autoUnclassifiedSet = new Set<string>();

  const addMatchedRow = (
    provider: Provider,
    rec: ExtractedRecord
  ) => {
    matchedRecordKeys.add(rec.key);
    const targetMap = provider === 'bkash' ? bkashMap : nagadMap;
    const override = overrides[`${provider}:${rec.phone}`];

    const existing = targetMap.get(rec.phone);
    if (existing) {
      // Avoid double counting the exact same record key
      return;
    }

    targetMap.set(rec.phone, {
      phone: rec.phone,
      provider,
      amount: override ? override.amount : rec.amount,
      commission: override ? override.commission : rec.commission,
      occurrences: rec.occurrences,
      sources: rec.sources,
      rawSnippets: rec.rawSnippets,
      isManualOverride: Boolean(override),
    });
  };

  if (parsedInputs.mode === 'separate') {
    for (const phone of parsedInputs.bkash) {
      const candidates = byPhone.get(phone) ?? [];
      const preferred =
        candidates.find((c) => c.providerHint === 'bkash') ??
        candidates.find((c) => !c.providerHint) ??
        candidates[0];
      if (preferred) {
        addMatchedRow('bkash', preferred);
      } else {
        bkashUnmatchedInList.push(phone);
      }
    }

    for (const phone of parsedInputs.nagad) {
      const candidates = byPhone.get(phone) ?? [];
      const preferred =
        candidates.find((c) => c.providerHint === 'nagad') ??
        candidates.find((c) => !c.providerHint) ??
        candidates[0];
      if (preferred) {
        addMatchedRow('nagad', preferred);
      } else {
        nagadUnmatchedInList.push(phone);
      }
    }
  } else {
    // Auto-detect mode using BK / NG tags inside the imported documents!
    for (const entry of parsedInputs.autoEntries) {
      const candidates = byPhone.get(entry.phone) ?? [];

      if (candidates.length === 0) {
        if (!autoUnmatchedInList.includes(entry.phone)) {
          autoUnmatchedInList.push(entry.phone);
        }
        continue;
      }

      if (entry.explicitProvider) {
        const preferred =
          candidates.find((c) => c.providerHint === entry.explicitProvider) ??
          candidates.find((c) => !c.providerHint) ??
          candidates[0];
        addMatchedRow(entry.explicitProvider, preferred);
      } else {
        const bkRec = candidates.find((c) => c.providerHint === 'bkash');
        const ngRec = candidates.find((c) => c.providerHint === 'nagad');
        const unknownRec = candidates.find((c) => !c.providerHint);

        if (bkRec) {
          addMatchedRow('bkash', bkRec);
        }
        if (ngRec) {
          addMatchedRow('nagad', ngRec);
        }
        if (!bkRec && !ngRec && unknownRec) {
          // Found in docs, but neither doc nor user line specified BK/NG
          autoUnclassifiedSet.add(entry.phone);
        }
      }
    }
  }

  const bkashMatched = Array.from(bkashMap.values());
  const nagadMatched = Array.from(nagadMap.values());

  const unmatchedInDocs = docRecords.filter(
    (rec) => !matchedRecordKeys.has(rec.key)
  );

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
    autoUnmatchedInList,
    autoUnclassified: Array.from(autoUnclassifiedSet),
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
