import React, { useLayoutEffect, useRef, useState } from 'react';
import { Download, Printer, Loader2 } from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { MatchedRow, ReconciliationResult } from '../types';
import { formatBDT } from '../lib/parser';
import { getEmbeddedFontsCss } from '../lib/fontEmbed';

interface A4ReportSheetProps {
  result: ReconciliationResult;
  reportTitle: string;
  onChangeReportTitle: (title: string) => void;
}

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;
const HEADER_AND_FOOTER_RESERVE = 185;

function splitRowsIntoColumns(rows: MatchedRow[], subColumns: number): MatchedRow[][] {
  if (subColumns <= 1 || rows.length === 0) return [rows];
  const mid = Math.ceil(rows.length / 2);
  return [rows.slice(0, mid), rows.slice(mid)];
}

export const A4ReportSheet: React.FC<A4ReportSheetProps> = ({
  result,
  reportTitle,
  onChangeReportTitle,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const bodyMeasureRef = useRef<HTMLDivElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [autoScale, setAutoScale] = useState(1);
  const [previewScale, setPreviewScale] = useState(1);

  const { bkashMatched, nagadMatched, totals } = result;
  const maxRows = Math.max(bkashMatched.length, nagadMatched.length);

  // Split each provider into 2 compact sub-columns when rows exceed 38
  const useSubColumns = maxRows > 38;
  const rowsPerSubColumn = useSubColumns ? Math.ceil(maxRows / 2) : maxRows;

  // Compute comfortable typography & padding based on density
  const fontSizePx =
    rowsPerSubColumn <= 22
      ? 10.5
      : rowsPerSubColumn <= 34
        ? 9.5
        : rowsPerSubColumn <= 48
          ? 8.5
          : 7.5;

  const cellPadY =
    rowsPerSubColumn <= 22
      ? 4.5
      : rowsPerSubColumn <= 34
        ? 3
        : rowsPerSubColumn <= 48
          ? 2
          : 1.5;

  const bkashChunks = splitRowsIntoColumns(bkashMatched, useSubColumns ? 2 : 1);
  const nagadChunks = splitRowsIntoColumns(nagadMatched, useSubColumns ? 2 : 1);

  // Measure actual table height inside A4 sheet and scale smoothly so it NEVER overflows 1 page
  useLayoutEffect(() => {
    const el = bodyMeasureRef.current;
    if (!el) return;
    // Reset to measure natural height first
    const naturalHeight = el.scrollHeight;
    const maxBodyHeight = A4_HEIGHT - HEADER_AND_FOOTER_RESERVE;
    if (naturalHeight > maxBodyHeight && naturalHeight > 0) {
      setAutoScale(Number((maxBodyHeight / naturalHeight).toFixed(4)));
    } else {
      setAutoScale(1);
    }
  }, [bkashMatched, nagadMatched, reportTitle, fontSizePx, cellPadY]);

  // Fit on-screen A4 preview cleanly inside container width
  useLayoutEffect(() => {
    const updatePreviewScale = () => {
      if (!previewWrapRef.current) return;
      const available = previewWrapRef.current.clientWidth - 24;
      if (available > 0 && available < A4_WIDTH) {
        setPreviewScale(available / A4_WIDTH);
      } else {
        setPreviewScale(1);
      }
    };
    updatePreviewScale();
    window.addEventListener('resize', updatePreviewScale);
    return () => window.removeEventListener('resize', updatePreviewScale);
  }, []);

  const todayFormatted = new Intl.DateTimeFormat('bn-BD', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setIsExporting(true);
    setExportError(null);

    try {
      const fontEmbedCSS = await getEmbeddedFontsCss();
      const dataUrl = await toPng(sheetRef.current, {
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
        width: A4_WIDTH,
        height: A4_HEIGHT,
        ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }),
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      const dateSlug = new Date().toISOString().slice(0, 10);
      pdf.save(`bkash-nagad-hisab-${dateSlug}.pdf`);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'পিডিএফ তৈরি করতে সমস্যা হয়েছে। প্রিন্ট বাটন দিয়ে PDF সেভ করুন।'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const renderProviderSubTable = (
    rows: MatchedRow[],
    startIndex: number,
    accentColor: string
  ) => (
    <table
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: `${fontSizePx}px`,
        lineHeight: 1.25,
      }}
    >
      <thead>
        <tr
          style={{
            backgroundColor: '#f8fafc',
            borderBottom: `1.5px solid ${accentColor}`,
            color: '#334155',
            fontWeight: 700,
          }}
        >
          <th style={{ padding: `${cellPadY + 1}px 3px`, textAlign: 'left', width: '20px' }}>
            #
          </th>
          <th style={{ padding: `${cellPadY + 1}px 4px`, textAlign: 'left' }}>
            নাম্বার
          </th>
          <th style={{ padding: `${cellPadY + 1}px 4px`, textAlign: 'right' }}>
            লেনদেন
          </th>
          <th style={{ padding: `${cellPadY + 1}px 4px`, textAlign: 'right' }}>
            কমিশন
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, idx) => (
          <tr
            key={row.phone}
            style={{
              borderBottom: '1px solid #e2e8f0',
              backgroundColor: idx % 2 === 1 ? '#fafafa' : '#ffffff',
            }}
          >
            <td
              style={{
                padding: `${cellPadY}px 3px`,
                color: '#64748b',
                fontFamily: 'JetBrains Mono, monospace',
              }}
            >
              {startIndex + idx + 1}
            </td>
            <td
              style={{
                padding: `${cellPadY}px 4px`,
                color: '#0f172a',
                fontFamily: 'JetBrains Mono, monospace',
                fontWeight: 500,
              }}
            >
              {row.phone}
            </td>
            <td
              style={{
                padding: `${cellPadY}px 4px`,
                color: '#0f172a',
                textAlign: 'right',
                fontFamily: 'JetBrains Mono, monospace',
              }}
            >
              {formatBDT(row.amount)}
            </td>
            <td
              style={{
                padding: `${cellPadY}px 4px`,
                color: '#047857',
                textAlign: 'right',
                fontFamily: 'JetBrains Mono, monospace',
                fontWeight: 600,
              }}
            >
              {formatBDT(row.commission)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <section id="pdf-preview-section" className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <h2 className="text-lg font-bold text-slate-900">
            ৪. ১ পৃষ্ঠার A4 পিডিএফ প্রিভিউ (অটো-ফিট)
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="report-title-input" className="text-xs text-slate-500">
              রিপোর্ট শিরোনাম:
            </label>
            <input
              id="report-title-input"
              type="text"
              value={reportTitle}
              onChange={(e) => onChangeReportTitle(e.target.value)}
              className="px-2.5 py-1 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-slate-400 w-full sm:w-80"
            />
            {autoScale < 1 && (
              <span className="text-[11px] text-slate-500 tabular-nums">
                · অটো-স্কেল: {Math.round(autoScale * 100)}% (১ পৃষ্ঠায় ফিট)
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            প্রিন্ট / ব্রাউজার PDF
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExporting || totals.grandMatchedCount === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                PDF তৈরি হচ্ছে...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                ১ পৃষ্ঠার A4 PDF ডাউনলোড
              </>
            )}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="no-print p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
          {exportError}
        </div>
      )}

      {/* Responsive Centered A4 Preview Frame */}
      <div
        ref={previewWrapRef}
        className="w-full flex justify-center bg-slate-200/70 border border-slate-300/80 rounded-xl p-3 sm:p-6 overflow-hidden print:bg-white print:border-0 print:p-0"
      >
        <div
          style={{
            width: `${A4_WIDTH * previewScale}px`,
            height: `${A4_HEIGHT * previewScale}px`,
          }}
          className="print:!w-[210mm] print:!h-[297mm]"
        >
          <div
            style={{
              width: `${A4_WIDTH}px`,
              height: `${A4_HEIGHT}px`,
              transform: `scale(${previewScale})`,
              transformOrigin: 'top left',
            }}
            className="print:!transform-none"
          >
            {/* Exact 794 x 1123 A4 Sheet with pure explicit inline hex styles */}
            <div
              ref={sheetRef}
              className="print-only-sheet shadow-lg"
              style={{
                width: `${A4_WIDTH}px`,
                height: `${A4_HEIGHT}px`,
                backgroundColor: '#ffffff',
                color: '#0f172a',
                padding: '22px 24px 18px 24px',
                boxSizing: 'border-box',
                position: 'relative',
                overflow: 'hidden',
                fontFamily: '"Noto Sans Bengali", "Hind Siliguri", sans-serif',
              }}
            >
            {/* A4 Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                borderBottom: '2px solid #0f172a',
                paddingBottom: '8px',
                marginBottom: '10px',
              }}
            >
              <div>
                <h1
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    margin: 0,
                    color: '#0f172a',
                    lineHeight: 1.25,
                  }}
                >
                  {reportTitle || 'বিকাশ ও নগদ লেনদেন ও কমিশন রিপোর্ট'}
                </h1>
                <p
                  style={{
                    fontSize: '10.5px',
                    color: '#475569',
                    margin: '2px 0 0 0',
                  }}
                >
                  তারিখ: {todayFormatted} · মোট ম্যাচড নাম্বার: {totals.grandMatchedCount}টি
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  textAlign: 'right',
                  fontSize: '10.5px',
                }}
              >
                <div
                  style={{
                    padding: '4px 10px',
                    backgroundColor: '#fff1f6',
                    border: '1px solid #fbcfe8',
                    borderRadius: '6px',
                  }}
                >
                  <div style={{ color: '#c20e5d', fontWeight: 700 }}>
                    বিকাশ ({totals.bkashCount}টি)
                  </div>
                  <div
                    style={{
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 600,
                      color: '#0f172a',
                    }}
                  >
                    ৳{formatBDT(totals.bkashAmount)} | কম: ৳{formatBDT(totals.bkashCommission)}
                  </div>
                </div>

                <div
                  style={{
                    padding: '4px 10px',
                    backgroundColor: '#fff4ee',
                    border: '1px solid #fed7aa',
                    borderRadius: '6px',
                  }}
                >
                  <div style={{ color: '#c84418', fontWeight: 700 }}>
                    নগদ ({totals.nagadCount}টি)
                  </div>
                  <div
                    style={{
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 600,
                      color: '#0f172a',
                    }}
                  >
                    ৳{formatBDT(totals.nagadAmount)} | কম: ৳{formatBDT(totals.nagadCommission)}
                  </div>
                </div>

                <div
                  style={{
                    padding: '4px 10px',
                    backgroundColor: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                  }}
                >
                  <div style={{ color: '#0f172a', fontWeight: 700 }}>সর্বমোট</div>
                  <div
                    style={{
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 700,
                      color: '#047857',
                    }}
                  >
                    ৳{formatBDT(totals.grandAmount)} | কম: ৳{formatBDT(totals.grandCommission)}
                  </div>
                </div>
              </div>
            </div>

            {/* Auto-fit Two-Column Body */}
            <div
              ref={bodyMeasureRef}
              style={{
                transform: autoScale < 1 ? `scale(${autoScale})` : undefined,
                transformOrigin: 'top left',
                width: autoScale < 1 ? `${100 / autoScale}%` : '100%',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '14px',
                  alignItems: 'start',
                }}
              >
                {/* Left Column: bKash */}
                <div
                  style={{
                    border: '1px solid #fbcfe8',
                    borderRadius: '6px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '5px 8px',
                      backgroundColor: '#e2136e',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                    }}
                  >
                    <span>বিকাশ (bKash) — {totals.bkashCount}টি</span>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                      ৳{formatBDT(totals.bkashAmount)} · কম: ৳{formatBDT(totals.bkashCommission)}
                    </span>
                  </div>

                  {bkashMatched.length === 0 ? (
                    <div
                      style={{
                        padding: '24px 8px',
                        textAlign: 'center',
                        fontSize: '11px',
                        color: '#64748b',
                      }}
                    >
                      বিকাশের কোনো ম্যাচড নাম্বার নেই
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: useSubColumns ? '1fr 1fr' : '1fr',
                        gap: useSubColumns ? '6px' : '0px',
                        padding: useSubColumns ? '4px' : '0px',
                      }}
                    >
                      {bkashChunks.map((chunk, cIdx) => {
                        const offset = cIdx === 0 ? 0 : bkashChunks[0].length;
                        return (
                          <div
                            key={cIdx}
                            style={{
                              border: useSubColumns ? '1px solid #f1f5f9' : 'none',
                            }}
                          >
                            {renderProviderSubTable(chunk, offset, '#e2136e')}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* bKash Subtotal Bar */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '5px 8px',
                      backgroundColor: '#fff1f6',
                      borderTop: '1.5px solid #e2136e',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      color: '#9d174d',
                    }}
                  >
                    <span>বিকাশ মোট</span>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                      লেনদেন: ৳{formatBDT(totals.bkashAmount)} · কমিশন: ৳{formatBDT(totals.bkashCommission)}
                    </span>
                  </div>
                </div>

                {/* Right Column: Nagad */}
                <div
                  style={{
                    border: '1px solid #fed7aa',
                    borderRadius: '6px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '5px 8px',
                      backgroundColor: '#f05a28',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                    }}
                  >
                    <span>নগদ (Nagad) — {totals.nagadCount}টি</span>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                      ৳{formatBDT(totals.nagadAmount)} · কম: ৳{formatBDT(totals.nagadCommission)}
                    </span>
                  </div>

                  {nagadMatched.length === 0 ? (
                    <div
                      style={{
                        padding: '24px 8px',
                        textAlign: 'center',
                        fontSize: '11px',
                        color: '#64748b',
                      }}
                    >
                      নগদের কোনো ম্যাচড নাম্বার নেই
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: useSubColumns ? '1fr 1fr' : '1fr',
                        gap: useSubColumns ? '6px' : '0px',
                        padding: useSubColumns ? '4px' : '0px',
                      }}
                    >
                      {nagadChunks.map((chunk, cIdx) => {
                        const offset = cIdx === 0 ? 0 : nagadChunks[0].length;
                        return (
                          <div
                            key={cIdx}
                            style={{
                              border: useSubColumns ? '1px solid #f1f5f9' : 'none',
                            }}
                          >
                            {renderProviderSubTable(chunk, offset, '#f05a28')}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Nagad Subtotal Bar */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '5px 8px',
                      backgroundColor: '#fff4ee',
                      borderTop: '1.5px solid #f05a28',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      color: '#9a3412',
                    }}
                  >
                    <span>নগদ মোট</span>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                      লেনদেন: ৳{formatBDT(totals.nagadAmount)} · কমিশন: ৳{formatBDT(totals.nagadCommission)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Pinned A4 Footer */}
            <div
              style={{
                position: 'absolute',
                bottom: '14px',
                left: '24px',
                right: '24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1.5px solid #cbd5e1',
                paddingTop: '6px',
                fontSize: '10.5px',
                color: '#334155',
                backgroundColor: '#ffffff',
              }}
            >
              <div style={{ fontWeight: 700 }}>
                সর্বমোট হিসাব ({totals.grandMatchedCount}টি নাম্বার):{' '}
                <span style={{ fontFamily: 'JetBrains Mono, monospace', color: '#0f172a' }}>
                  মোট লেনদেন ৳{formatBDT(totals.grandAmount)}
                </span>{' '}
                ·{' '}
                <span style={{ fontFamily: 'JetBrains Mono, monospace', color: '#047857' }}>
                  মোট কমিশন ৳{formatBDT(totals.grandCommission)}
                </span>
              </div>
              <div style={{ color: '#64748b' }}>পৃষ্ঠা ১ / ১ (A4 অটো-ফিট)</div>
            </div>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
};
