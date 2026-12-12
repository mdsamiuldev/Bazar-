import type { ImportedFileItem } from '../types';

export function buildSampleDataset(): {
  files: ImportedFileItem[];
  pastedNumbers: string;
} {
  const files: ImportedFileItem[] = [];
  const selectedToSearch: string[] = [];

  // Create 10 sample charts/PDFs with 50 entries each = 500 entries total (mixed BK & NG)
  for (let f = 1; f <= 10; f++) {
    const lines: string[] = [`চার্ট #${f} — নাম্বার | মাধ্যম | লেনদেন | কমিশন`];

    for (let r = 1; r <= 50; r++) {
      const globalIdx = (f - 1) * 50 + r;
      const prefix = globalIdx % 2 === 0 ? '017' : '019';
      const suffix = String(10000000 + globalIdx * 173).slice(0, 8);
      const phone = `${prefix}${suffix}`;

      const isBkash = globalIdx % 2 === 1;
      const tag = isBkash
        ? globalIdx % 5 === 0
          ? 'বিকে'
          : 'BK'
        : globalIdx % 6 === 0
          ? 'এনজি'
          : 'NG';

      const amount = 5000 + ((globalIdx * 1350) % 75000);
      const comm = Number((amount * (isBkash ? 0.0041 : 0.004)).toFixed(2));

      lines.push(`${r}. ${phone}  ${tag}  ${amount}  ${comm}`);

      // Pick 1 number from each of the 10 charts to test finding across all 10 files!
      if (r === 17) {
        selectedToSearch.push(phone);
      }
    }

    const isPdf = f % 2 === 1;
    files.push({
      id: `sample-${f}`,
      name: isPdf ? `agent-chart-${f}.pdf` : `sheet-photo-${f}.jpg`,
      size: 165000 + f * 18400,
      kind: isPdf ? 'pdf' : 'image',
      status: 'done',
      progress: 100,
      method: isPdf ? 'pdf-text' : 'image-ocr',
      pageCount: 1,
      extractedText: lines.join('\n'),
    });
  }

  // Add 1 unmatched number to show unmatched detection as well
  selectedToSearch.push('01899998888');

  return {
    files,
    pastedNumbers: selectedToSearch.join('\n'),
  };
}
