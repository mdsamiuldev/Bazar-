import { useCallback, useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import type {
  ImportedFileItem,
  InputMode,
  ManualOverride,
  OcrLanguage,
  Provider,
} from './types';
import { extractFileText } from './lib/extractors';
import {
  extractRecordsFromFiles,
  parsePastedNumbers,
  reconcileRecords,
} from './lib/parser';
import { buildSampleDataset } from './lib/sampleData';
import { FileImporterPane } from './components/FileImporterPane';
import { NumberInputPane } from './components/NumberInputPane';
import { MatchedResultsSection } from './components/MatchedResultsSection';
import { A4ReportSheet } from './components/A4ReportSheet';

const MAX_FILES = 20;

export default function App() {
  const [files, setFiles] = useState<ImportedFileItem[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [ocrLang, setOcrLang] = useState<OcrLanguage>('eng');
  const [extraCustomText, setExtraCustomText] = useState('');

  const [inputMode, setInputMode] = useState<InputMode>('auto');
  const [bkashText, setBkashText] = useState('');
  const [nagadText, setNagadText] = useState('');
  const [autoText, setAutoText] = useState('');
  const [fallbackCommissionPct, setFallbackCommissionPct] = useState<number>(0);

  const [overrides, setOverrides] = useState<Record<string, ManualOverride>>({});
  const [reportTitle, setReportTitle] = useState(
    'বিকাশ ও নগদ লেনদেন ও কমিশন রিপোর্ট'
  );
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  const processSingleFile = useCallback(
    async (fileObj: File, itemId: string, lang: OcrLanguage) => {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === itemId ? { ...f, status: 'processing', progress: 5 } : f
        )
      );

      try {
        const res = await extractFileText(fileObj, lang, (progress) => {
          setFiles((prev) =>
            prev.map((f) => (f.id === itemId ? { ...f, progress } : f))
          );
        });

        setFiles((prev) =>
          prev.map((f) =>
            f.id === itemId
              ? {
                  ...f,
                  status: 'done',
                  progress: 100,
                  method: res.method,
                  pageCount: res.pageCount,
                  extractedText: res.text,
                }
              : f
          )
        );
      } catch (err) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === itemId
              ? {
                  ...f,
                  status: 'error',
                  progress: 0,
                  error:
                    err instanceof Error
                      ? err.message
                      : 'ফাইল প্রসেস করা যায়নি',
                }
              : f
          )
        );
      }
    },
    []
  );

  const handleAddFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList).filter((file) => {
        const name = file.name.toLowerCase();
        return (
          file.type === 'application/pdf' ||
          name.endsWith('.pdf') ||
          file.type.startsWith('image/') ||
          /\.(png|jpe?g|webp|bmp)$/i.test(name)
        );
      });

      if (incoming.length === 0) return;

      const remainingSlots = Math.max(0, MAX_FILES - files.length);
      if (remainingSlots === 0) {
        setLimitNotice(`সর্বোচ্চ ${MAX_FILES}টি ফাইল একসাথে রাখা যাবে।`);
        return;
      }

      const accepted = incoming.slice(0, remainingSlots);
      if (incoming.length > remainingSlots) {
        setLimitNotice(
          `সর্বোচ্চ সীমা ${MAX_FILES}টি হওয়ায় প্রথম ${remainingSlots}টি ফাইল নেওয়া হয়েছে।`
        );
      } else {
        setLimitNotice(null);
      }

      const newItems: { item: ImportedFileItem; file: File }[] = accepted.map(
        (file) => {
          const isPdf =
            file.type === 'application/pdf' ||
            file.name.toLowerCase().endsWith('.pdf');
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          return {
            file,
            item: {
              id,
              name: file.name,
              size: file.size,
              kind: isPdf ? 'pdf' : 'image',
              status: 'pending',
              progress: 0,
              extractedText: '',
            },
          };
        }
      );

      setFiles((prev) => [...prev, ...newItems.map((n) => n.item)]);
      if (!selectedFileId && newItems[0]) {
        setSelectedFileId(newItems[0].item.id);
      }

      for (const { item, file } of newItems) {
        await processSingleFile(file, item.id, ocrLang);
      }
    },
    [files.length, ocrLang, processSingleFile, selectedFileId]
  );

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (selectedFileId === id) {
        setSelectedFileId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleClearAll = () => {
    setFiles([]);
    setExtraCustomText('');
    setSelectedFileId(null);
    setOverrides({});
    setLimitNotice(null);
  };

  const handleUpdateExtractedText = (id: string, text: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, extractedText: text } : f))
    );
  };

  const handleLoadSampleData = () => {
    const sample = buildSampleDataset();
    setFiles(sample.files);
    setExtraCustomText('');
    setSelectedFileId(sample.files[0].id);
    setInputMode('auto');
    setAutoText(sample.pastedNumbers);
    setOverrides({});
    setLimitNotice(null);
  };

  const docRecords = useMemo(
    () =>
      extractRecordsFromFiles(files, fallbackCommissionPct, extraCustomText),
    [files, fallbackCommissionPct, extraCustomText]
  );

  const parsedNumbers = useMemo(
    () => parsePastedNumbers(inputMode, bkashText, nagadText, autoText),
    [inputMode, bkashText, nagadText, autoText]
  );

  const reconciliation = useMemo(
    () => reconcileRecords(parsedNumbers, docRecords, overrides),
    [parsedNumbers, docRecords, overrides]
  );

  const handleOverrideRow = (
    provider: Provider,
    phone: string,
    amount: number,
    commission: number
  ) => {
    setOverrides((prev) => ({
      ...prev,
      [`${provider}:${phone}`]: { amount, commission },
    }));
  };

  const handleResetOverride = (provider: Provider, phone: string) => {
    setOverrides((prev) => {
      const copy = { ...prev };
      delete copy[`${provider}:${phone}`];
      return copy;
    });
  };

  const handleAssignUnclassified = (phone: string, provider: Provider) => {
    const label = provider === 'bkash' ? 'BK' : 'NG';
    setAutoText((prev) => {
      const lines = prev.split('\n');
      let replaced = false;
      const updated = lines.map((line) => {
        if (!replaced && line.includes(phone)) {
          replaced = true;
          return `${phone} ${label}`;
        }
        return line;
      });
      return updated.join('\n');
    });
  };

  const handleAddMissingDocPhoneToProvider = (
    phone: string,
    provider: Provider
  ) => {
    if (inputMode === 'separate') {
      if (provider === 'bkash') {
        setBkashText((prev) => (prev.trim() ? `${prev.trim()}\n${phone}` : phone));
      } else {
        setNagadText((prev) => (prev.trim() ? `${prev.trim()}\n${phone}` : phone));
      }
    } else {
      const tag = provider === 'bkash' ? 'BK' : 'NG';
      setAutoText((prev) =>
        prev.trim() ? `${prev.trim()}\n${phone} ${tag}` : `${phone} ${tag}`
      );
    }
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* 3-Zone Top Bar */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            হিসাবম্যাচ
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#import-section"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              ফাইল ও টেক্সট
            </a>
            <a
              href="#numbers-section"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              নাম্বার তালিকা
            </a>
            <a
              href="#results-section"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              ম্যাচড ফলাফল
            </a>
            <a
              href="#pdf-preview-section"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              A4 পিডিএফ প্রিভিউ
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('pdf-preview-section')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              ১ পৃষ্ঠার A4 PDF
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="top"
        className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-8"
      >
        {/* Concise Workspace Intro */}
        <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              বিকাশ ও নগদ হিসাব ম্যাচিং ও A4 রিপোর্ট
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-3xl">
              বাম পাশে একসাথে ১০টি পিডিএফ বা ছবি দিলে সব তথ্য একটি বক্সে জমা হবে; ডান পাশে আপনার নাম্বারগুলো দিলে পাশে থাকা BK/বিকে ও NG/এনজি দেখে একবারেই বিকাশ ও নগদ আলাদা হয়ে যাবে।
            </p>
          </div>
          <div className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            ডকুমেন্টে প্রাপ্ত এন্ট্রি: {docRecords.length}টি · ম্যাচড: {reconciliation.totals.grandMatchedCount}টি
          </div>
        </div>

        {limitNotice && (
          <div className="no-print px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
            {limitNotice}
          </div>
        )}

        {/* Dual Pane Workbench */}
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 flex flex-col">
            <FileImporterPane
              files={files}
              selectedFileId={selectedFileId}
              ocrLang={ocrLang}
              onChangeOcrLang={setOcrLang}
              onAddFiles={handleAddFiles}
              onSelectFile={setSelectedFileId}
              onRemoveFile={handleRemoveFile}
              onClearAll={handleClearAll}
              onUpdateExtractedText={handleUpdateExtractedText}
              extraCustomText={extraCustomText}
              onChangeExtraCustomText={setExtraCustomText}
              detectedRecordCount={docRecords.length}
              onLoadSampleData={handleLoadSampleData}
            />
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <NumberInputPane
              mode={inputMode}
              onChangeMode={setInputMode}
              bkashText={bkashText}
              nagadText={nagadText}
              autoText={autoText}
              onChangeBkashText={setBkashText}
              onChangeNagadText={setNagadText}
              onChangeAutoText={setAutoText}
              parsedNumbers={parsedNumbers}
              autoUnclassified={reconciliation.autoUnclassified}
              bkashMatchedCount={reconciliation.totals.bkashCount}
              nagadMatchedCount={reconciliation.totals.nagadCount}
              fallbackCommissionPct={fallbackCommissionPct}
              onChangeFallbackCommissionPct={setFallbackCommissionPct}
              onAssignUnclassified={handleAssignUnclassified}
            />
          </div>
        </div>

        {/* Matched & Unmatched Results */}
        <div className="no-print">
          <MatchedResultsSection
            result={reconciliation}
            onOverrideRow={handleOverrideRow}
            onResetOverride={handleResetOverride}
            onAddMissingDocPhoneToProvider={handleAddMissingDocPhoneToProvider}
          />
        </div>

        {/* 1-Page A4 PDF Auto-Fit Preview & Export */}
        <A4ReportSheet
          result={reconciliation}
          reportTitle={reportTitle}
          onChangeReportTitle={setReportTitle}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>হিসাবম্যাচ · সম্পূর্ণ ব্রাউজার-ভিত্তিক পিডিএফ ও ওসিআর ম্যাচিং টুল</span>
          <span>কোনো পেইড API বা সার্ভারে ডেটা আপলোড ছাড়াই নিরাপদে কাজ করে</span>
        </div>
      </footer>
    </div>
  );
}
