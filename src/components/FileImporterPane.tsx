import React, { useMemo, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';
import type { ImportedFileItem, OcrLanguage } from '../types';

interface FileImporterPaneProps {
  files: ImportedFileItem[];
  selectedFileId: string | null;
  ocrLang: OcrLanguage;
  onChangeOcrLang: (lang: OcrLanguage) => void;
  onAddFiles: (fileList: FileList | File[]) => void;
  onSelectFile: (id: string) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onUpdateExtractedText: (id: string, text: string) => void;
  extraCustomText: string;
  onChangeExtraCustomText: (text: string) => void;
  detectedRecordCount: number;
  onLoadSampleData: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const FileImporterPane: React.FC<FileImporterPaneProps> = ({
  files,
  selectedFileId,
  ocrLang,
  onChangeOcrLang,
  onAddFiles,
  onSelectFile,
  onRemoveFile,
  onClearAll,
  onUpdateExtractedText,
  extraCustomText,
  onChangeExtraCustomText,
  detectedRecordCount,
  onLoadSampleData,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [textViewMode, setTextViewMode] = useState<'combined' | 'single'>('combined');
  const [copiedCombined, setCopiedCombined] = useState(false);

  const selectedFile =
    files.find((f) => f.id === selectedFileId) ?? files[0] ?? null;

  const completedCount = files.filter((f) => f.status === 'done').length;
  const processingCount = files.filter((f) => f.status === 'processing').length;

  const combinedAllFilesText = useMemo(() => {
    const parts: string[] = [];
    files.forEach((f, idx) => {
      if (f.extractedText.trim()) {
        parts.push(`=== [ফাইল ${idx + 1}: ${f.name}] ===\n${f.extractedText.trim()}`);
      }
    });
    if (extraCustomText.trim()) {
      parts.push(`=== [অতিরিক্ত পেস্ট করা তথ্য] ===\n${extraCustomText.trim()}`);
    }
    return parts.join('\n\n');
  }, [files, extraCustomText]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const handleCopyAllText = () => {
    if (!combinedAllFilesText.trim()) return;
    navigator.clipboard.writeText(combinedAllFilesText);
    setCopiedCombined(true);
    setTimeout(() => setCopiedCombined(false), 1800);
  };

  const totalCombinedLines = combinedAllFilesText
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('=== [')).length;

  return (
    <section
      id="import-section"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden h-full"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            ১. সব পিডিএফ ও ছবি একসাথে ({files.length}টি ফাইল · {detectedRecordCount}টি এন্ট্রি)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            একসাথে ১০টি বা তার বেশি পিডিএফ/ছবি দিন — সব তথ্য নিচে একটি বক্সে একসাথে চলে আসবে
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLoadSampleData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-slate-600" />
            নমুনা ডেটা দেখুন
          </button>
          {(files.length > 0 || extraCustomText.trim()) && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              সব মুছুন
            </button>
          )}
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4 flex-1">
        {/* OCR Language Selector & Status Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeOcrLang('eng')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ocrLang === 'eng'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ইংরেজি + BK/NG (দ্রুত OCR)
            </button>
            <button
              type="button"
              onClick={() => onChangeOcrLang('eng+ben')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ocrLang === 'eng+ben'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              বাংলা + ইংরেজি OCR
            </button>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            <span>সম্পন্ন: {completedCount}/{files.length}</span>
            {processingCount > 0 && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-amber-700 font-medium">
                  চলছে: {processingCount}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex flex-col items-center justify-center gap-2 px-4 py-5 border-2 border-dashed rounded-xl text-center transition-colors cursor-pointer ${
            isDragging
              ? 'border-slate-900 bg-slate-50'
              : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/70'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,application/pdf,image/png,image/jpeg,image/jpg,image/webp,image/bmp"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddFiles(e.target.files);
                e.target.value = '';
              }
            }}
            className="hidden"
          />
          <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-700">
            <Upload className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900">
              একসাথে ১০টি বা তার বেশি পিডিএফ / চার্টের ছবি যোগ করুন
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              নতুন ফাইল দিলে আগের ফাইলগুলোর সাথেই যুক্ত থাকবে (সর্বোচ্চ ২০টি ফাইল)
            </p>
          </div>
        </div>

        {/* Imported File Queue */}
        {files.length > 0 && (
          <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
            {files.map((file, index) => {
              const isSelected =
                textViewMode === 'single' && selectedFile?.id === file.id;
              return (
                <div
                  key={file.id}
                  onClick={() => {
                    onSelectFile(file.id);
                    setTextViewMode('single');
                  }}
                  className={`flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isSelected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {index + 1}.
                    </span>
                    {file.kind === 'pdf' ? (
                      <FileText
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-rose-600'
                        }`}
                      />
                    ) : (
                      <ImageIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-sky-600'
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex items-center gap-2">
                      <p className="font-medium truncate">{file.name}</p>
                      <span
                        className={`text-[11px] tabular-nums shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        ({formatFileSize(file.size)}
                        {file.pageCount ? ` · ${file.pageCount} পৃ.` : ''})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {file.status === 'processing' && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {file.progress}%
                      </span>
                    )}
                    {file.status === 'done' && (
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          isSelected ? 'text-emerald-400' : 'text-emerald-600'
                        }`}
                      />
                    )}
                    {file.status === 'error' && (
                      <AlertCircle className="w-4 h-4 text-rose-500" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFile(file.id);
                      }}
                      title="ফাইল সরান"
                      className={`p-1 rounded hover:bg-black/10 transition-colors cursor-pointer ${
                        isSelected
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-400 hover:text-rose-600'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Unified Box for ALL Extracted Files OR Single File Editor */}
        <div className="flex flex-col flex-1 min-h-[240px]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setTextViewMode('combined')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  textViewMode === 'combined'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                সব ফাইলের একসাথে বক্স ({files.length})
              </button>
              <button
                type="button"
                onClick={() => setTextViewMode('single')}
                disabled={!selectedFile}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                  textViewMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                নির্বাচিত ফাইল এডিট
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500 tabular-nums">
                {textViewMode === 'combined'
                  ? `মোট ${totalCombinedLines} লাইন`
                  : selectedFile
                    ? `${selectedFile.extractedText.split('\n').filter(Boolean).length} লাইন`
                    : ''}
              </span>
              {textViewMode === 'combined' && combinedAllFilesText.trim() && (
                <button
                  type="button"
                  onClick={handleCopyAllText}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                >
                  {copiedCombined ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      কপি হয়েছে
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      সব কপি
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {textViewMode === 'combined' ? (
            <div className="flex flex-col gap-2 flex-1">
              <textarea
                readOnly={files.length > 0}
                value={files.length > 0 ? combinedAllFilesText : extraCustomText}
                onChange={(e) => {
                  if (files.length === 0) {
                    onChangeExtraCustomText(e.target.value);
                  }
                }}
                placeholder={
                  '১০টি পিডিএফ বা ছবি অ্যাড করলে সবগুলোর ৫০০+ নাম্বারের তথ্য একসাথে এই একটি বক্সেই চলে আসবে।\n\n(অথবা ফাইল ছাড়া সরাসরি এখানেও চার্টের টেক্সট পেস্ট করতে পারেন, যেমন: 01712345678 BK 50000 205)'
                }
                className="w-full flex-1 min-h-[240px] p-3 font-mono text-xs leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 resize-y"
              />
              {files.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  সব ফাইলের তথ্য এখানে একত্রিত হয়েছে। কোনো একটি ফাইলের টেক্সট সংশোধন করতে চাইলে উপরের ফাইলটিতে ক্লিক করে &ldquo;নির্বাচিত ফাইল এডিট&rdquo; মোডে যান।
                </p>
              )}
            </div>
          ) : selectedFile ? (
            selectedFile.status === 'error' ? (
              <div className="flex-1 flex items-center justify-center p-4 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 text-center">
                ফাইলটি পড়তে সমস্যা হয়েছে: {selectedFile.error || 'অজানা ত্রুটি'}
              </div>
            ) : (
              <textarea
                value={selectedFile.extractedText}
                onChange={(e) =>
                  onUpdateExtractedText(selectedFile.id, e.target.value)
                }
                placeholder={
                  selectedFile.status === 'processing'
                    ? 'টেক্সট বের করা হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...'
                    : 'এই ফাইল থেকে কোনো টেক্সট পাওয়া যায়নি বা আপনি নিজে এডিট করতে পারেন'
                }
                className="w-full flex-1 min-h-[240px] p-3 font-mono text-xs leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 resize-y"
              />
            )
          ) : (
            <div className="flex-1 min-h-[240px] flex items-center justify-center p-6 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
              প্রথমে পিডিএফ বা ছবি আপলোড করুন।
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
