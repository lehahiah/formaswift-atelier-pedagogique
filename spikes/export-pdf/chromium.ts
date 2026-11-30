import { chromium } from "playwright";
import type { Snapshot } from "../data-model/src/index.ts";
import { COPYRIGHT, renderHtml } from "./html.ts";

/** Option A : HTML sémantique imprimé par Chromium (PDF balisé demandé). */
export async function buildPdfChromium(s: Snapshot, mapSvg: string, opts: { tagged?: boolean; fontCss?: string; logoDataUrl?: string } = {}): Promise<Buffer> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(renderHtml(s, mapSvg, opts.fontCss, opts.logoDataUrl), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      tagged: opts.tagged ?? true,
      outline: true,
      displayHeaderFooter: true,
      headerTemplate: `<div style="font-size:7pt;width:100%;text-align:right;padding-right:17mm;color:#65757d">FormaSwift | Atelier de conception pédagogique | ${s.audience === "apprenant" ? "Version apprenant" : "Version concepteur"}</div>`,
      footerTemplate: `<div style="font-size:7pt;width:100%;text-align:center;color:#65757d">${COPYRIGHT}<br>Page <span class="pageNumber"></span> sur <span class="totalPages"></span></div>`,
      margin: { top: "18mm", bottom: "22mm", left: "16mm", right: "16mm" },
    });
  } finally {
    await browser.close();
  }
}
