import React, { useMemo, useState } from 'react';
import {
  Search,
  Copy,
  Check,
  Pencil,
  RotateCcw,
  Plus,
} from 'lucide-react';
import type {
  MatchedRow,
  Provider,
  ReconciliationResult,
} from '../types';
import { formatBDT } from '../lib/parser';

interface MatchedResultsSectionProps {
  result: ReconciliationResult;
  onOverrideRow: (
    provider: Provider,
    phone: string,
    amount: number,
    commission: number
  ) => void;
  onResetOverride: (provider: Provider, phone: string) => void;
  onAddMissingDocPhoneToProvider: (phone: string, provider: Provider) => void;
}

interface ProviderTableProps {
  title: string;
  provider: Provider;
  accentHex: string;
  headerBgClass: string;
  rows: MatchedRow[];
  totalAmount: number;
  totalCommission: number;
  searchQuery: string;
  onOverrideRow: (
    provider: Provider,
    phone: string,
    amount: number,
    commission: number
  ) => void;
  onResetOverride: (provider: Provider, phone: string) => void;
}

const ProviderMatchedTable: React.FC<ProviderTableProps> = ({
  title,
  provider,
  accentHex,
  headerBgClass,
  rows,
  totalAmount,
  totalCommission,
  searchQuery,
  onOverrideRow,
  onResetOverride,
}) => {
  const [editingPhone, setEditingPhone] = useState<string | null>(null);
  const [draftAmount, setDraftAmount] = useState<string>('');
  const [draftCommission, setDraftCommission] = useState<string>('');

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return rows;
    return rows.filter((r) => r.phone.includes(q));
  }, [rows, searchQuery]);

  const startEdit = (row: MatchedRow) => {
    setEditingPhone(row.phone);
    setDraftAmount(String(row.amount));
    setDraftCommission(String(row.commission));
  };

  const commitEdit = (phone: string) => {
    const amt = Number.parseFloat(draftAmount);
    const comm = Number.parseFloat(draftCommission);
    onOverrideRow(
      provider,
      phone,
      Number.isFinite(amt) && amt >= 0 ? amt : 0,
      Number.isFinite(comm) && comm >= 0 ? comm : 0
    );
    setEditingPhone(null);
  };

  return (
    <div className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 ${headerBgClass}`}
      >
        <div className="flex items-center gap-2">
          <span
            className="text-sm font-semibold"
            style={{ color: accentHex }}
          >
            {title}
          </span>
          <span className="text-xs text-slate-600 tabular-nums">
            · {rows.length}টি নাম্বার
          </span>
        </div>
        <div className="text-xs font-medium text-slate-800 tabular-nums">
          মোট: ৳{formatBDT(totalAmount)} · কমিশন: ৳{formatBDT(totalCommission)}
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          {rows.length === 0
            ? `এখনো কোনো ${title} নাম্বার ডকুমেন্টের সাথে মেলেনি`
            : 'সার্চ অনুযায়ী কোনো নাম্বার পাওয়া যায়নি'}
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                <th className="py-2.5 px-2">মোবাইল নাম্বার</th>
                <th className="py-2.5 px-2 text-right">লেনদেন (৳)</th>
                <th className="py-2.5 px-2 text-right">কমিশন (৳)</th>
                <th className="py-2.5 pl-2 pr-4 w-16 text-right">এডিট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRows.map((row, idx) => {
                const isEditing = editingPhone === row.phone;
                return (
                  <tr
                    key={row.phone}
                    className="hover:bg-slate-50/80 transition-colors"
                    title={row.rawSnippets[0] || ''}
                  >
                    <td className="py-2 pl-4 pr-2 text-slate-400 font-mono tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-2 font-mono tabular-nums text-slate-900 font-medium">
                      <div className="flex items-center gap-1.5">
                        <span>{row.phone}</span>
                        {row.occurrences > 1 && (
                          <span className="text-[10px] text-slate-500 font-sans">
                            ({row.occurrences}বার)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-900">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={draftAmount}
                          onChange={(e) => setDraftAmount(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitEdit(row.phone);
                            if (e.key === 'Escape') setEditingPhone(null);
                          }}
                          className="w-24 px-1.5 py-0.5 text-right bg-white border border-slate-300 rounded text-xs"
                          autoFocus
                        />
                      ) : (
                        formatBDT(row.amount)
                      )}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={draftCommission}
                          onChange={(e) => setDraftCommission(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitEdit(row.phone);
                            if (e.key === 'Escape') setEditingPhone(null);
                          }}
                          className="w-20 px-1.5 py-0.5 text-right bg-white border border-slate-300 rounded text-xs"
                        />
                      ) : (
                        formatBDT(row.commission)
                      )}
                    </td>
                    <td className="py-2 pl-2 pr-4 text-right">
                      {isEditing ? (
                        <button
                          type="button"
                          onClick={() => commitEdit(row.phone)}
                          className="px-2 py-0.5 text-[11px] font-medium bg-slate-900 text-white rounded cursor-pointer"
                        >
                          সেভ
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(row)}
                            title="লেনদেন/কমিশন সংশোধন করুন"
                            className="p-1 text-slate-400 hover:text-slate-800 rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {row.isManualOverride && (
                            <button
                              type="button"
                              onClick={() => onResetOverride(provider, row.phone)}
                              title="আগের মানে ফিরুন"
                              className="p-1 text-amber-600 hover:text-amber-800 rounded cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-xs">
              <tr>
                <td colSpan={2} className="py-2.5 pl-4 pr-2 text-slate-800">
                  মোট ({rows.length}টি)
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900">
                  ৳{formatBDT(totalAmount)}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700">
                  ৳{formatBDT(totalCommission)}
                </td>
                <td className="py-2.5 pr-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};

export const MatchedResultsSection: React.FC<MatchedResultsSectionProps> = ({
  result,
  onOverrideRow,
  onResetOverride,
  onAddMissingDocPhoneToProvider,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const [showAllExtraDocs, setShowAllExtraDocs] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { totals } = result;
  const totalUnmatchedInList =
    result.bkashUnmatchedInList.length +
    result.nagadUnmatchedInList.length +
    result.autoUnmatchedInList.length;

  const filteredExtraDocs = useMemo(() => {
    const q = docSearchQuery.trim();
    if (!q) return result.unmatchedInDocs;
    return result.unmatchedInDocs.filter(
      (rec) =>
        rec.phone.includes(q) ||
        (rec.providerHint === 'bkash' && 'bkash bk বিকাশ'.includes(q.toLowerCase())) ||
        (rec.providerHint === 'nagad' && 'nagad ng নগদ'.includes(q.toLowerCase()))
    );
  }, [result.unmatchedInDocs, docSearchQuery]);

  const displayedExtraDocs = showAllExtraDocs
    ? filteredExtraDocs
    : filteredExtraDocs.slice(0, 60);

  const handleCopyList = (key: string, items: string[]) => {
    if (items.length === 0) return;
    navigator.clipboard.writeText(items.join('\n'));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <section id="results-section" className="flex flex-col gap-6">
      {/* Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            ৩. ম্যাচড ফলাফল ও হিসাব
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            BK/NG অনুযায়ী বিকাশ ও নগদ আলাদা তালিকা, লেনদেন-কমিশনের মোট হিসাব এবং অমিল নাম্বারসমূহ
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ম্যাচড নাম্বার খুঁজুন (017...)"
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 font-mono"
          />
        </div>
      </div>

      {/* 4-column Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
        <div className="p-4">
          <p className="text-xs font-medium text-[#C20E5D]">বিকাশ ম্যাচড (BK)</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            ৳{formatBDT(totals.bkashAmount)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums mt-1">
            {totals.bkashCount}টি নাম্বার · কমিশন ৳{formatBDT(totals.bkashCommission)}
          </p>
        </div>

        <div className="p-4">
          <p className="text-xs font-medium text-[#C84418]">নগদ ম্যাচড (NG)</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            ৳{formatBDT(totals.nagadAmount)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums mt-1">
            {totals.nagadCount}টি নাম্বার · কমিশন ৳{formatBDT(totals.nagadCommission)}
          </p>
        </div>

        <div className="p-4 bg-slate-50/70">
          <p className="text-xs font-medium text-slate-700">সর্বমোট (বিকাশ + নগদ)</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            ৳{formatBDT(totals.grandAmount)}
          </p>
          <p className="text-xs text-emerald-700 font-medium tabular-nums mt-1">
            {totals.grandMatchedCount}টি ম্যাচড · মোট কমিশন ৳{formatBDT(totals.grandCommission)}
          </p>
        </div>

        <div className="p-4">
          <p className="text-xs font-medium text-slate-600">অমিল / অবশিষ্ট</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {totalUnmatchedInList}টি মেলেনি
          </p>
          <p className="text-xs text-slate-500 tabular-nums mt-1">
            ডকুমেন্টে অতিরিক্ত আছে: {result.unmatchedInDocs.length}টি
          </p>
        </div>
      </div>

      {/* Matched Tables: bKash & Nagad */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProviderMatchedTable
          title="বিকাশ (bKash / BK)"
          provider="bkash"
          accentHex="#C20E5D"
          headerBgClass="bg-[#FFF1F6]"
          rows={result.bkashMatched}
          totalAmount={totals.bkashAmount}
          totalCommission={totals.bkashCommission}
          searchQuery={searchQuery}
          onOverrideRow={onOverrideRow}
          onResetOverride={onResetOverride}
        />

        <ProviderMatchedTable
          title="নগদ (Nagad / NG)"
          provider="nagad"
          accentHex="#C84418"
          headerBgClass="bg-[#FFF4EE]"
          rows={result.nagadMatched}
          totalAmount={totals.nagadAmount}
          totalCommission={totals.nagadCommission}
          searchQuery={searchQuery}
          onOverrideRow={onOverrideRow}
          onResetOverride={onResetOverride}
        />
      </div>

      {/* Unmatched Numbers Section */}
      {(totalUnmatchedInList > 0 || result.unmatchedInDocs.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* In user's pasted list, not found in documents */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  আপনার তালিকায় আছে, ডকুমেন্টে মেলেনি ({totalUnmatchedInList}টি)
                </h3>
                <p className="text-[11px] text-slate-500">
                  আপনার পেস্ট করা নাম্বারগুলো যেগুলো ১০টি ফাইলের কোথাও পাওয়া যায়নি
                </p>
              </div>
              {totalUnmatchedInList > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopyList('unmatched-list', [
                      ...result.autoUnmatchedInList,
                      ...result.bkashUnmatchedInList,
                      ...result.nagadUnmatchedInList,
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  {copiedKey === 'unmatched-list' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      কপি হয়েছে
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      সব কপি
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="p-4 max-h-64 overflow-y-auto flex flex-col gap-3 text-xs">
              {totalUnmatchedInList === 0 ? (
                <p className="text-slate-500 text-center py-4">
                  আপনার পেস্ট করা সব নাম্বার ডকুমেন্টের সাথে মিলে গেছে!
                </p>
              ) : (
                <>
                  {result.autoUnmatchedInList.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-slate-700 mb-1.5">
                        ডকুমেন্টে পাওয়া যায়নি ({result.autoUnmatchedInList.length}টি)
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-rose-700 tabular-nums">
                        {result.autoUnmatchedInList.map((p) => (
                          <span key={p}>{p}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {result.bkashUnmatchedInList.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[#C20E5D] mb-1.5">
                        বিকাশ ({result.bkashUnmatchedInList.length}টি)
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-slate-700 tabular-nums">
                        {result.bkashUnmatchedInList.map((p) => (
                          <span key={p}>{p}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {result.nagadUnmatchedInList.length > 0 && (
                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-[11px] font-semibold text-[#C84418] mb-1.5">
                        নগদ ({result.nagadUnmatchedInList.length}টি)
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-slate-700 tabular-nums">
                        {result.nagadUnmatchedInList.map((p) => (
                          <span key={p}>{p}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Found in documents, not in user's pasted list */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  ডকুমেন্টে থাকা অবশিষ্ট নাম্বার ({result.unmatchedInDocs.length}টি)
                </h3>
                <p className="text-[11px] text-slate-500">
                  ফাইলগুলোতে পাওয়া গেছে কিন্তু আপনার সার্চ তালিকায় ছিল না
                </p>
              </div>
              {result.unmatchedInDocs.length > 10 && (
                <input
                  type="text"
                  value={docSearchQuery}
                  onChange={(e) => setDocSearchQuery(e.target.value)}
                  placeholder="খুঁজুন..."
                  className="w-32 px-2.5 py-1 text-xs font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
                />
              )}
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
              {filteredExtraDocs.length === 0 ? (
                <p className="text-slate-500 text-center py-6">
                  অতিরিক্ত কোনো নাম্বার নেই।
                </p>
              ) : (
                <>
                  {displayedExtraDocs.map((rec) => (
                    <div
                      key={rec.key}
                      className="flex items-center justify-between gap-2 px-4 py-2 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums font-medium text-slate-900">
                            {rec.phone}
                          </span>
                          {rec.providerHint === 'bkash' && (
                            <span className="text-[11px] font-semibold text-[#C20E5D]">
                              · BK
                            </span>
                          )}
                          {rec.providerHint === 'nagad' && (
                            <span className="text-[11px] font-semibold text-[#C84418]">
                              · NG
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 tabular-nums truncate">
                          লেনদেন: ৳{formatBDT(rec.amount)} · কমিশন: ৳{formatBDT(rec.commission)} · {rec.sources[0]}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onAddMissingDocPhoneToProvider(rec.phone, 'bkash')
                          }
                          className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-medium text-[#C20E5D] bg-rose-50 border border-rose-200 rounded hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" />
                          বিকাশ
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAddMissingDocPhoneToProvider(rec.phone, 'nagad')
                          }
                          className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-medium text-[#C84418] bg-orange-50 border border-orange-200 rounded hover:bg-orange-100 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" />
                          নগদ
                        </button>
                      </div>
                    </div>
                  ))}
                  {filteredExtraDocs.length > 60 && !showAllExtraDocs && (
                    <div className="p-2.5 text-center bg-slate-50">
                      <button
                        type="button"
                        onClick={() => setShowAllExtraDocs(true)}
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 underline cursor-pointer"
                      >
                        বাকি আরও {filteredExtraDocs.length - 60}টি দেখুন
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
