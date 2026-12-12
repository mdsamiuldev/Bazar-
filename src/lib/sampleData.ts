import type { ImportedFileItem } from '../types';

export function buildSampleDataset(): {
  files: ImportedFileItem[];
  bkashNumbers: string;
  nagadNumbers: string;
} {
  const bkashList: string[] = [];
  const nagadList: string[] = [];
  const doc1Lines: string[] = ['bKash Agent Statement - Batch 01', 'Number | Amount | Commission'];
  const doc2Lines: string[] = ['নগদ ডিস্ট্রিবিউশন শিট (স্ক্যান ওসিআর)', 'মোবাইল | লেনদেন | কমিশন'];
  const doc3Lines: string[] = ['Daily Combined Cash-In Log'];

  // 30 bKash numbers (26 matched, 4 unmatched in list)
  for (let i = 1; i <= 30; i++) {
    const suffix = String(1000000 + i * 137).slice(0, 7);
    const phone = `0171${suffix}`;
    bkashList.push(phone);

    if (i <= 26) {
      const amount = 12000 + i * 2750;
      const comm = Number((amount * 0.0041).toFixed(2));
      if (i <= 18) {
        doc1Lines.push(`${i}. ${phone}  |  ${amount.toLocaleString('en-US')}  |  ${comm}`);
      } else {
        doc3Lines.push(`bKash ${phone} Amt: ${amount} Comm: ${comm}`);
      }
    }
  }

  // 30 Nagad numbers (26 matched, 4 unmatched in list)
  for (let i = 1; i <= 30; i++) {
    const suffix = String(2000000 + i * 193).slice(0, 7);
    const phone = `0192${suffix}`;
    nagadList.push(phone);

    if (i <= 26) {
      const amount = 9500 + i * 2400;
      const comm = Number((amount * 0.004).toFixed(2));
      if (i <= 18) {
        doc2Lines.push(`${i}) ${phone}   ${amount}   ${comm}`);
      } else {
        doc3Lines.push(`নগদ ${phone} লেনদেন: ${amount} কমিশন: ${comm}`);
      }
    }
  }

  // Add 3 extra numbers present in documents but NOT in user's pasted lists
  doc3Lines.push('01888112233  |  45000  |  184.50');
  doc3Lines.push('01677445566  |  32500  |  130.00');
  doc1Lines.push('01555998877  |  18000  |  73.80');

  const files: ImportedFileItem[] = [
    {
      id: 'sample-1',
      name: 'bkash-statement-day1.pdf',
      size: 184320,
      kind: 'pdf',
      status: 'done',
      progress: 100,
      method: 'pdf-text',
      pageCount: 2,
      extractedText: doc1Lines.join('\n'),
    },
    {
      id: 'sample-2',
      name: 'nagad-sheet-photo.jpg',
      size: 412600,
      kind: 'image',
      status: 'done',
      progress: 100,
      method: 'image-ocr',
      pageCount: 1,
      extractedText: doc2Lines.join('\n'),
    },
    {
      id: 'sample-3',
      name: 'daily-summary-ocr.pdf',
      size: 295400,
      kind: 'pdf',
      status: 'done',
      progress: 100,
      method: 'pdf-ocr',
      pageCount: 1,
      extractedText: doc3Lines.join('\n'),
    },
  ];

  return {
    files,
    bkashNumbers: bkashList.join('\n'),
    nagadNumbers: nagadList.join('\n'),
  };
}
