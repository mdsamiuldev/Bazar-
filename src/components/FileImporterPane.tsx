import React, { useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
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
  onLoadSampleData,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const selectedFile =
    files.find((f) => f.id === selectedFileId) ?? files[0] ?? null;

  const completedCount = files.filter((f) => f.status === 'done').length;
  const processingCount = files.filter((f) => f.status === 'processing').length;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  return (
    <section
      id="import-section"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden h-full"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            ১. পিডিএফ ও ছবি ইমপোর্ট ({files.length}/১২ ফাইল)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            একসাথে ৮–১০টি পিডিএফ বা ছবি দিন — ব্রাউজারেই অটোমেটিক টেক্সট রূপান্তর হবে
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
          {files.length > 0 && (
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
              ইংরেজি ও সংখ্যা (দ্রুত OCR)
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
            <span>সম্পন্ন: {completedCount}</span>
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
          className={`flex flex-col items-center justify-center gap-2 px-4 py-6 border-2 border-dashed rounded-xl text-center transition-colors cursor-pointer ${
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
          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-700">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900">
              পিডিএফ বা ছবি এখানে টেনে ছাড়ুন অথবা ক্লিক করে ফাইল বাছুন
            </p>
            <p className="text-xs text-slate-500 mt-1">
              সাপোর্টেড: PDF (ডিজিটাল ও স্ক্যান করা), PNG, JPG, WEBP · একসাথে ৮–১২টি ফাইল
            </p>
          </div>
        </div>

        {/* Imported File List */}
        {files.length > 0 && (
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
            {files.map((file) => {
              const isSelected = selectedFile?.id === file.id;
              return (
                <div
                  key={file.id}
                  onClick={() => onSelectFile(file.id)}
                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {file.kind === 'pdf' ? (
                      <FileText
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-rose-600'
                        }`}
                      />
                    ) : (
                      <ImageIcon
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-sky-600'
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium truncate">{file.name}</p>
                      <div
                        className={`flex items-center gap-1.5 text-[11px] tabular-nums ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <span>{formatFileSize(file.size)}</span>
                        {file.pageCount && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{file.pageCount} পৃষ্ঠা</span>
                          </>
                        )}
                        {file.method && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {file.method === 'pdf-text'
                                ? 'PDF টেক্সট'
                                : file.method === 'pdf-ocr'
                                  ? 'PDF OCR'
                                  : 'ছবি OCR'}
                            </span>
                          </>
                        )}
                      </div>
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
                        isSelected ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-rose-600'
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

        {/* Extracted Text Preview & Editor */}
        <div className="flex flex-col flex-1 min-h-[220px]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="extracted-text-area"
              className="text-xs font-medium text-slate-700 truncate"
            >
              {selectedFile
                ? `রূপান্তরিত টেক্সট — ${selectedFile.name}`
                : 'রূপান্তরিত টেক্সট প্রিভিউ'}
            </label>
            {selectedFile && selectedFile.status === 'done' && (
              <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                {selectedFile.extractedText.split('\n').filter(Boolean).length} লাইন
              </span>
            )}
          </div>

          {selectedFile ? (
            selectedFile.status === 'error' ? (
              <div className="flex-1 flex items-center justify-center p-4 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 text-center">
                ফাইলটি পড়তে সমস্যা হয়েছে: {selectedFile.error || 'অজানা ত্রুটি'}
              </div>
            ) : (
              <textarea
                id="extracted-text-area"
                value={selectedFile.extractedText}
                onChange={(e) => onUpdateExtractedText(selectedFile.id, e.target.value)}
                placeholder={
                  selectedFile.status === 'processing'
                    ? 'টেক্সট বের করা হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...'
                    : 'এই ফাইল থেকে কোনো টেক্সট পাওয়া যায়নি বা আপনি নিজে এডিট করতে পারেন'
                }
                className="w-full flex-1 min-h-[220px] p-3 font-mono text-xs leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 resize-y"
              />
            )
          ) : (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center p-6 bg-slate-50 border border-slate-200 rounded-lg text-center">
              <p className="text-sm font-medium text-slate-700">
                এখনো কোনো ফাইল যোগ করা হয়নি
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                উপরে পিডিএফ বা ছবির স্ক্রিনশট আপলোড করলে প্রতিটি ফাইলের টেক্সট এখানে অটোমেটিক দেখাবে এবং আপনি প্রয়োজনে এডিটও করতে পারবেন।
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
