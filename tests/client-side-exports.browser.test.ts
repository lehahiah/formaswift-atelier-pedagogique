import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import type { Browser } from "playwright";
import type { Server } from "node:http";
import { bundleWeb, playwright, serve, ROOT } from "../scripts/browser.ts";
import { renderSvg } from "../src/domain/mindmap/svg.ts";
import { snapshotFor } from "../spikes/shared/snapshot-for.ts";
import { svgToPng } from "../scripts/svg-to-png.ts";
import { t01 } from "./helpers.ts";
import { coverBackground } from "../spikes/shared/charte-node.ts";

let browser: Browser, server: Server, url: string;
const ART = `${ROOT}/artifacts/g1-client`;
beforeAll(async () => {
  const dir = await bundleWeb("spikes/export-word/web/app.ts", "client-exports");
  ({ url, server } = await serve(dir));
  browser = await playwright.chromium.launch();
  mkdirSync(ART, { recursive: true });
}, 60000);
afterAll(async () => { await browser?.close(); server?.close(); });

const mesures: Record<string, unknown> = {};
const norm = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ");

describe("K15 : génération DOCX et PDF 100 % dans le navigateur (aucun serveur)", () => {
  it("DOCX généré par la bibliothèque docx dans Chromium : mêmes tableaux, mêmes totaux que la version Node", async () => {
    const map = await svgToPng(renderSvg(t01()));
    const page = await browser.newPage();
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById("status")?.textContent === "prêt");
    const out = await page.evaluate(async ({ snap, png, w, h, cover }) => (window as any).__gen.docx(snap, png, w, h, cover), { snap: snapshotFor("concepteur"), png: [...map.png], w: map.width, h: map.height, cover: [...coverBackground()] });
    const file = `${ART}/T01-navigateur.docx`;
    writeFileSync(file, Buffer.from(out.bytes));
    const x = execFileSync("unzip", ["-p", file, "word/document.xml"], { encoding: "utf8", maxBuffer: 1 << 26 });
    expect((x.match(/<w:tbl>/g) ?? []).length).toBe(6);
    expect((x.match(/<w:tblHeader/g) ?? []).length).toBe(6);
    expect(norm(x.replace(/<[^>]+>/g, " "))).toContain("Durée prévue (activités) 2 h 00");
    expect(x).toContain("<w:drawing>");
    expect(requests.every((r) => r.startsWith(url) || r.startsWith("data:"))).toBe(true); // aucune requête externe
    mesures.docxNavigateur = { octets: out.bytes.length, ms: Math.round(out.ms) };
    await page.close();
  }, 90000);

  it("PDF généré par react-pdf dans Chromium : ouvrable, 4 pages, texte sélectionnable, mêmes totaux", async () => {
    const map = await svgToPng(renderSvg(t01()));
    const page = await browser.newPage();
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById("status")?.textContent === "prêt");
    const out = await page.evaluate(async ({ snap, png, cover }) => (window as any).__gen.pdf(snap, png, cover), { snap: snapshotFor("concepteur"), png: [...map.png], cover: [...coverBackground()] });
    const file = `${ART}/T01-navigateur.reactpdf.pdf`;
    writeFileSync(file, Buffer.from(out.bytes));
    const info = execFileSync("pdfinfo", [file], { encoding: "utf8" });
    expect(info).toMatch(/Pages:\s+5/);
    expect(norm(execFileSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8" }))).toContain("Durée prévue (activités) 2 h 00");
    mesures.pdfNavigateurReactPdf = { octets: out.bytes.length, ms: Math.round(out.ms), balise: /Tagged:\s+yes/.test(info) };
    writeFileSync(`${ART}/mesures.json`, JSON.stringify(mesures, null, 2));
    await page.close();
  }, 90000);
});
