import { chromium } from "playwright";

/** Rasterise un SVG en PNG haute définition via Chromium (compatibilité Word / PDF). */
export async function svgToPng(svg: string, scale = 2, fontCss = ""): Promise<{ png: Buffer; width: number; height: number }> {
  const m = svg.match(/width="(\d+)" height="(\d+)"/)!;
  const width = Number(m[1]), height = Number(m[2]);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    await page.setContent(`<!doctype html><style>${fontCss}</style><body style="margin:0;background:#fff">${svg}</body>`);
    await page.evaluate(() => document.fonts.ready);
    const png = await page.locator("svg").screenshot({ type: "png" });
    return { png, width, height };
  } finally {
    await browser.close();
  }
}
