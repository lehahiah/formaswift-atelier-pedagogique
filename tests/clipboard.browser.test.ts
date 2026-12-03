import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Locator, Page } from "playwright";
import { fresh, openExample, startApp, type App } from "./app-helpers.ts";
import { COPYRIGHT } from "../src/domain/index.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const allow = (p: Page) => p.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: app.base });
const clip = (p: Page) => p.evaluate(async () => {
  const [item] = await navigator.clipboard.read();
  const read = async (t: string) => (item!.types.includes(t) ? await (await item!.getType(t)).text() : null);
  return { html: await read("text/html"), text: await read("text/plain") };
});
const toast = (p: Page) => p.locator(".copytoast.on");
const prog = (p: Page) => p.locator(".prog").first();
const opacity = (l: Locator) => l.evaluate((e) => Number(getComputedStyle(e).opacity));
const noHScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

describe("G2-36 copier vers Word, Google Docs ou un champ simple", () => {
  it("« Copier le document » : HTML propre et texte simple dans le presse-papiers, manques entre crochets, pied gardé, message", async () => {
    const p = await fresh(app);
    await allow(p);
    await openExample(p, "export");
    await prog(p).getByRole("button", { name: "Copier le document" }).click();
    await toast(p).waitFor();
    expect(await toast(p).textContent()).toMatch(/^Document copié\. Collez-le dans Word, Google Docs ou votre logiciel \(Ctrl\+V\)\. \d+ mentions? à compléter/);
    const c = await clip(p);
    expect(c.html).toMatch(/<h1>[^<]+<\/h1>/);
    expect(c.html).toMatch(/<h2>Objectifs<\/h2>/);
    expect(c.html).not.toMatch(/class=/);
    expect(c.text).toContain("[À compléter : ");
    expect(c.text!.trim().endsWith(COPYRIGHT)).toBe(true);
  });

  it("« Copier cette partie » : visible au survol et au clavier, copie l'intertitre et son contenu, sans le pied", async () => {
    const p = await fresh(app);
    await allow(p);
    await openExample(p, "export");
    const btn = p.locator(".paper").getByRole("button", { name: "Copier la partie « Objectifs »" });
    expect(await opacity(btn)).toBe(0);
    await btn.locator("xpath=..").hover();
    await expect.poll(() => opacity(btn)).toBe(1);
    await p.mouse.move(0, 0);
    await btn.focus();
    await p.keyboard.press("Shift+Tab"); await p.keyboard.press("Tab"); // focus clavier (focus-visible)
    await expect.poll(() => opacity(btn)).toBe(1);
    await p.keyboard.press("Enter");
    await toast(p).waitFor();
    expect(await toast(p).textContent()).toContain("« Objectifs » copié.");
    const c = await clip(p);
    expect(c.text!.split("\n")[0]).toBe("Objectifs");
    expect(c.text).toContain("- Distinguer faits et interprétations");
    expect(c.text).not.toContain(COPYRIGHT);
    expect(c.html).toMatch(/^(<meta charset="utf-8">)?<h2>Objectifs<\/h2>/);
  });

  it("syllabus et dossier de conception : mêmes boutons ; la carte n'est pas copiée en image", async () => {
    const p = await fresh(app);
    await allow(p);
    await openExample(p, "export");
    await p.getByRole("tab", { name: "Syllabus (pédagogique)" }).click();
    expect(await p.locator(".paper .copypart").count()).toBeGreaterThan(4);
    const dossier = p.locator("section", { has: p.locator("#h-dossier") });
    expect(await dossier.locator(".copypart").count()).toBeGreaterThan(4);
    await dossier.getByRole("button", { name: "Copier le document" }).click();
    await toast(p).waitFor();
    const c = await clip(p);
    expect(c.html).toContain("Dossier de conception pédagogique");
    expect(c.html).not.toMatch(/<svg/);
    await dossier.getByRole("tab", { name: /apprenant/i }).click();
    expect(await dossier.locator(".copypart").count()).toBeGreaterThan(2);
  });

  it("copie refusée par le navigateur : message clair avec la solution de repli, rien ne casse", async () => {
    const p = await fresh(app);
    await p.addInitScript(() => { Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }); });
    await openExample(p, "export");
    await prog(p).getByRole("button", { name: "Copier le document" }).click();
    await toast(p).waitFor();
    expect(await p.locator(".copytoast.ko").textContent()).toContain("Sélectionnez le texte dans l'aperçu et copiez-le avec Ctrl+C.");
  });

  it("téléphone 375 px : bouton de chaque partie toujours visible, 44 px, sans défilement horizontal", async () => {
    const p = await fresh(app, { width: 375, height: 800, touch: true });
    await openExample(p, "export");
    const btn = p.locator(".paper .copypart").first();
    await btn.scrollIntoViewIfNeeded();
    expect(await opacity(btn)).toBe(1);
    const box = (await btn.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
    expect(await noHScroll(p)).toBe(true);
  });
});
