import React from 'react';
import { Trash2, ArrowRightLeft } from 'lucide-react';
import type { InputMode, ParsedInputNumbers, Provider } from '../types';

interface NumberInputPaneProps {
  mode: InputMode;
  onChangeMode: (mode: InputMode) => void;
  bkashText: string;
  nagadText: string;
  autoText: string;
  onChangeBkashText: (val: string) => void;
  onChangeNagadText: (val: string) => void;
  onChangeAutoText: (val: string) => void;
  parsedNumbers: ParsedInputNumbers;
  fallbackCommissionPct: number;
  onChangeFallbackCommissionPct: (val: number) => void;
  onAssignUnclassified: (phone: string, provider: Provider) => void;
}

export const NumberInputPane: React.FC<NumberInputPaneProps> = ({
  mode,
  onChangeMode,
  bkashText,
  nagadText,
  autoText,
  onChangeBkashText,
  onChangeNagadText,
  onChangeAutoText,
  parsedNumbers,
  fallbackCommissionPct,
  onChangeFallbackCommissionPct,
  onAssignUnclassified,
}) => {
  const totalUnique = parsedNumbers.bkash.length + parsedNumbers.nagad.length;

  return (
    <section
      id="numbers-section"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden h-full"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            ২. বিকাশ ও নগদ নাম্বার পেস্ট ({totalUnique}টি সক্রিয়)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ৫০টি বা তার বেশি নাম্বার কপি করে নিচে পেস্ট করুন (বাংলা বা ইংরেজি সংখ্যা)
          </p>
        </div>

        {/* Mode Segmented Toggle */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => onChangeMode('separate')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'separate'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            আলাদা বক্স
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('auto')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'auto'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            একসাথে অটো-ডিটেক্ট
          </button>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4 flex-1">
        {mode === 'separate' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
            {/* bKash Input Box */}
            <div className="flex flex-col border border-slate-200 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FFF1F6] border-b border-rose-200/70">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-[#C20E5D]">
                    বিকাশ (bKash)
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-medium text-slate-700 tabular-nums">
                    {parsedNumbers.bkash.length}টি
                  </span>
                  {bkashText && (
                    <button
                      type="button"
                      onClick={() => onChangeBkashText('')}
                      title="বিকাশ তালিকা মুছুন"
                      className="text-slate-400 hover:text-rose-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <textarea
                value={bkashText}
                onChange={(e) => onChangeBkashText(e.target.value)}
                placeholder={
                  'প্রতি লাইনে একটি নাম্বার পেস্ট করুন:\n01712345678\n01819876543\n০১৭১১০০২২৩৩'
                }
                className="w-full flex-1 min-h-[260px] p-3 font-mono text-xs leading-relaxed text-slate-900 bg-white focus:outline-none resize-y"
              />
              {parsedNumbers.bkashRawCount > parsedNumbers.bkash.length && (
                <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 tabular-nums">
                  ডুপ্লিকেট বাদ দিয়ে {parsedNumbers.bkash.length}টি ইউনিক নাম্বার নেওয়া হয়েছে
                </div>
              )}
            </div>

            {/* Nagad Input Box */}
            <div className="flex flex-col border border-slate-200 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FFF4EE] border-b border-orange-200/70">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-[#C84418]">
                    নগদ (Nagad)
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-medium text-slate-700 tabular-nums">
                    {parsedNumbers.nagad.length}টি
                  </span>
                  {nagadText && (
                    <button
                      type="button"
                      onClick={() => onChangeNagadText('')}
                      title="নগদ তালিকা মুছুন"
                      className="text-slate-400 hover:text-rose-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <textarea
                value={nagadText}
                onChange={(e) => onChangeNagadText(e.target.value)}
                placeholder={
                  'প্রতি লাইনে একটি নাম্বার পেস্ট করুন:\n01911223344\n01677889900\n০১৮৫৫৬৬৭৭৮৮'
                }
                className="w-full flex-1 min-h-[260px] p-3 font-mono text-xs leading-relaxed text-slate-900 bg-white focus:outline-none resize-y"
              />
              {parsedNumbers.nagadRawCount > parsedNumbers.nagad.length && (
                <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 tabular-nums">
                  ডুপ্লিকেট বাদ দিয়ে {parsedNumbers.nagad.length}টি ইউনিক নাম্বার নেওয়া হয়েছে
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 flex-1">
            <div className="flex flex-col border border-slate-200 rounded-xl overflow-hidden flex-1">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs">
                <span className="font-medium text-slate-700">
                  মিশ্র নাম্বার পেস্ট করুন (যেমন: bKash 017... অথবা Nagad 019...)
                </span>
                <span className="text-slate-500 tabular-nums shrink-0">
                  বিকাশ: {parsedNumbers.bkash.length} · নগদ: {parsedNumbers.nagad.length}
                </span>
              </div>
              <textarea
                value={autoText}
                onChange={(e) => onChangeAutoText(e.target.value)}
                placeholder={
                  'উদাহরণ:\nbKash:\n01712345678\n01819876543\n\nNagad:\n01911223344\n01677889900\n\nঅথবা প্রতি লাইনে লিখুন: বিকাশ 01712345678 বা নগদ 01911223344'
                }
                className="w-full flex-1 min-h-[230px] p-3 font-mono text-xs leading-relaxed text-slate-900 bg-white focus:outline-none resize-y"
              />
            </div>

            {parsedNumbers.autoUnclassified.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-medium text-amber-900">
                    {parsedNumbers.autoUnclassified.length}টি নাম্বারের মাধ্যম (বিকাশ/নগদ) বোঝা যায়নি — নিচে থেকে বাছুন:
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 max-h-32 overflow-y-auto">
                  {parsedNumbers.autoUnclassified.map((phone) => (
                    <div
                      key={phone}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-amber-200/80 rounded-md text-xs"
                    >
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {phone}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAssignUnclassified(phone, 'bkash')}
                          className="px-2 py-1 text-[11px] font-medium text-[#C20E5D] bg-rose-50 border border-rose-200 rounded hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          বিকাশ-এ নিন
                        </button>
                        <button
                          type="button"
                          onClick={() => onAssignUnclassified(phone, 'nagad')}
                          className="px-2 py-1 text-[11px] font-medium text-[#C84418] bg-orange-50 border border-orange-200 rounded hover:bg-orange-100 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          নগদ-এ নিন
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Fallback Commission Setting Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <ArrowRightLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>ডকুমেন্টে কমিশন না থাকলে অটো কমিশন হার (%):</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              max="10"
              step="0.01"
              value={fallbackCommissionPct}
              onChange={(e) => {
                const v = Number.parseFloat(e.target.value);
                onChangeFallbackCommissionPct(Number.isFinite(v) && v >= 0 ? v : 0);
              }}
              className="w-20 px-2.5 py-1 font-mono tabular-nums text-xs text-right bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
            />
            <span className="text-slate-500">% (০ = শুধু ডকুমেন্ট থেকে)</span>
          </div>
        </div>
      </div>
    </section>
  );
};
