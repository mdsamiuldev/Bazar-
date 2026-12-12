const GOOGLE_FONTS_CSS_URL =
  'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap';

let cachedFontCss: string | null = null;

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read font blob'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export async function getEmbeddedFontsCss(): Promise<string | null> {
  if (cachedFontCss !== null) {
    return cachedFontCss;
  }

  try {
    const res = await fetch(GOOGLE_FONTS_CSS_URL, { mode: 'cors' });
    if (!res.ok) return null;
    let cssText = await res.text();

    const urlMatches = Array.from(cssText.matchAll(/url\((https?:\/\/[^)]+)\)/g));
    const uniqueUrls = Array.from(new Set(urlMatches.map((m) => m[1])));

    const replacements = new Map<string, string>();
    await Promise.all(
      uniqueUrls.map(async (fontUrl) => {
        try {
          const fontRes = await fetch(fontUrl, { mode: 'cors' });
          if (!fontRes.ok) return;
          const blob = await fontRes.blob();
          const dataUrl = await blobToDataUrl(blob);
          replacements.set(fontUrl, dataUrl);
        } catch {
          // Ignore individual font subset fetch failure
        }
      })
    );

    for (const [originalUrl, dataUrl] of replacements.entries()) {
      cssText = cssText.split(originalUrl).join(dataUrl);
    }

    cachedFontCss = cssText;
    return cachedFontCss;
  } catch {
    return null;
  }
}
