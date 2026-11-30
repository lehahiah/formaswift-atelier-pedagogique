import { chromium } from "playwright";
import type { Snapshot } from "../data-model/src/index.ts";
import { renderHtml } from "./html.ts";

/** Option A : HTML sémantique imprimé par Chromium (PDF balisé demandé). */
export async function buildPdfChromium(s: Snapshot, mapSvg: string, opts: { tagged?: boolean; fontCss?: string; coverDataUrl?: string } = {}): Promise<Buffer> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(renderHtml(s, mapSvg, opts.fontCss, opts.coverDataUrl), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      tagged: opts.tagged ?? true,
      outline: true,
      displayHeaderFooter: false, // en-tête et pied de page : marges CSS (la couverture n'en a pas)
    });
  } finally {
    await browser.close();
  }
}
