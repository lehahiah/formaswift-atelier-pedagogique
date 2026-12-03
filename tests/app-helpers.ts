import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";
import type { Server } from "node:http";
import { playwright, serve, ROOT } from "../scripts/browser.ts";

/** Aides communes aux tests de bout en bout de l'application (construite par tests/global-build.ts). */
export interface App { base: string; browser: Browser; contexts: BrowserContext[]; close(): Promise<void> }

export async function startApp(): Promise<App> {
  const { url, server }: { url: string; server: Server } = await serve(join(ROOT, "out"));
  const browser = await playwright.chromium.launch();
  const contexts: BrowserContext[] = [];
  return { base: url, browser, contexts, close: async () => { for (const c of contexts) await c.close(); await browser.close(); server.close(); } };
}

export async function fresh(app: App, opts: { width?: number; height?: number; touch?: boolean } = {}): Promise<Page> {
  const ctx = await app.browser.newContext({ acceptDownloads: true, viewport: { width: opts.width ?? 1280, height: opts.height ?? 1000 }, ...(opts.touch ? { hasTouch: true, isMobile: true } : {}) });
  app.contexts.push(ctx);
  const page = await ctx.newPage();
  await page.goto(app.base + "/");
  await page.waitForSelector("h1");
  return page;
}

export const projectId = (p: Page) => new URL(p.url()).searchParams.get("id")!;
export const upload = (p: Page, text: string, name = "projet.json") => p.getByLabel("Ouvrir une sauvegarde (fichier téléchargé depuis l'atelier)").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });
export async function download(p: Page, click: () => Promise<void>): Promise<string> {
  const [dl] = await Promise.all([p.waitForEvent("download"), click()]);
  return readFileSync((await dl.path())!, "utf8");
}
export const rawRecord = (p: Page, id: string) => p.evaluate((i) => new Promise<any>((res, rej) => { const r = indexedDB.open("formaswift-atelier"); r.onsuccess = () => { const g = r.result.transaction("projects").objectStore("projects").get(i); g.onsuccess = () => { r.result.close(); res(g.result); }; g.onerror = () => rej(g.error); }; r.onerror = () => rej(r.error); }), id);
/** Contenu métier du projet tel qu'enregistré (révision courante). */
export const savedData = async (p: Page, id: string) => JSON.parse((await rawRecord(p, id)).current.text);
/** Attend la fin de l'enregistrement différé (600 ms) puis de l'écriture. */
export const settled = (p: Page) => p.waitForFunction(() => document.body.textContent?.includes("Enregistré à"), undefined, { timeout: 8000 });
const HEADING: Record<string, string> = { vue: "h-synth", fiche: "h-fiche", carte: "h-carte", objectifs: "h-objectifs", activites: "h-activites", controles: "h-ctrl", export: "h-save" };
export async function createProject(p: Page, title: string, space: keyof typeof HEADING = "fiche") {
  await p.getByLabel("Titre du projet").fill(title);
  await p.getByRole("button", { name: "Créer le projet" }).click();
  await p.waitForURL(/\/projet\/\?id=/);
  await p.waitForSelector("h1");
  await collapseParcours(p);
  await goSpace(p, space);
}
/** Va dans un espace du projet (navigation par fragment d'URL, comme le menu). */
/** Réduit le parcours (ouvert à l'arrivée sur un nouveau projet) pour qu'il ne recouvre pas les éléments testés. */
export async function collapseParcours(p: Page) {
  const w = p.locator(".parcours[data-open=true] .pc-pill");
  if (await w.count()) await w.click();
}
export async function goSpace(p: Page, space: keyof typeof HEADING) {
  await p.evaluate((h) => { window.location.hash = h; }, space);
  await p.waitForSelector(`#${HEADING[space]}`);
}
/** Ouvre l'exemple T01 et arrive dans l'espace demandé (la carte par défaut, pour les tests historiques). */
export async function openExample(p: Page, space: keyof typeof HEADING = "carte") {
  await p.getByRole("button", { name: /Ouvrir l'exemple/ }).click();
  await p.waitForURL(/\/projet\/\?id=/);
  await p.waitForSelector("#h-synth");
  await goSpace(p, space);
  if (space === "carte") await p.waitForSelector("ul[role=tree]");
}
