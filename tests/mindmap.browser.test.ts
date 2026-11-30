import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Browser, Page } from "playwright";
import type { Server } from "node:http";
import { bundleWeb, playwright, serve, ROOT } from "../scripts/browser.ts";
import { bigMap } from "../spikes/mindmap/src/gen.ts";

let browser: Browser, server: Server, url: string;
const ART = `${ROOT}/artifacts/g1-02`;

beforeAll(async () => {
  const dir = await bundleWeb("spikes/mindmap/web/app.ts", "mindmap", [["fixtures/T01_fixture.json", "T01_fixture.json"]]);
  ({ url, server } = await serve(dir));
  browser = await playwright.chromium.launch();
  mkdirSync(ART, { recursive: true });
}, 60000);
afterAll(async () => { await browser?.close(); server?.close(); });

async function open(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(url);
  await page.waitForSelector('li[role=treeitem]');
  return page;
}
const labels = (p: Page) => p.$$eval("#tree li", (ls) => ls.map((l) => (l.querySelector(":scope > .label") as HTMLElement).textContent));
const data = (p: Page) => p.evaluate(() => (window as any).__getData());
const focusTree = async (p: Page) => { await p.keyboard.press("Tab"); expect(await p.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("treeitem"); };

describe("G1-02 interface carte, clavier uniquement (Chromium réel)", () => {
  it("un seul arrêt de tabulation dans l'arbre (tabindex itinérant) et focus visible", async () => {
    const p = await open();
    expect(await p.$$eval('li[role=treeitem][tabindex="0"]', (l) => l.length)).toBe(1);
    await focusTree(p);
    const outline = await p.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth);
    expect(parseFloat(outline)).toBeGreaterThanOrEqual(2);
    await p.close();
  });

  it("flèches, replier et déplier (aria-expanded) et vue SVG synchronisée", async () => {
    const p = await open();
    await focusTree(p);
    expect(await labels(p)).toHaveLength(4);
    await p.keyboard.press("ArrowLeft"); // replie la racine
    expect(await p.getAttribute("li[data-id=c1]", "aria-expanded")).toBe("false");
    expect(await labels(p)).toHaveLength(1);
    expect(await p.$$eval("#svgbox [data-node]", (n) => n.length)).toBe(1);
    await p.keyboard.press("ArrowRight"); // déplie
    expect(await p.getAttribute("li[data-id=c1]", "aria-expanded")).toBe("true");
    await p.keyboard.press("ArrowRight"); // premier enfant
    expect(await p.evaluate(() => (document.activeElement as HTMLElement).dataset.id)).toBe("c2");
    await p.keyboard.press("End");
    expect(await p.evaluate(() => (document.activeElement as HTMLElement).dataset.id)).toBe("c4");
    await p.keyboard.press("Home");
    expect(await p.evaluate(() => (document.activeElement as HTMLElement).dataset.id)).toBe("c1");
    await p.close();
  });

  it("renomme (F2) : tree, SVG, outline et modèle cohérents ; Échap annule", async () => {
    const p = await open();
    await focusTree(p);
    await p.keyboard.press("ArrowDown"); // c2
    await p.keyboard.press("F2");
    await p.keyboard.press("Control+a");
    await p.keyboard.type("Distinguer les faits des opinions");
    await p.keyboard.press("Enter");
    expect(await labels(p)).toContain("Distinguer les faits des opinions");
    expect(await p.textContent("#svgbox")).toContain("Distinguer les faits des opinions");
    expect(await p.textContent("#outline")).toContain("Distinguer les faits des opinions");
    expect((await data(p)).entities.nodes.find((n: any) => n.id === "c2").label).toBe("Distinguer les faits des opinions");
    expect(await p.evaluate(() => (document.activeElement as HTMLElement).dataset.id)).toBe("c2");
    await p.keyboard.press("F2");
    await p.keyboard.type("à ne pas garder");
    await p.keyboard.press("Escape");
    expect(await labels(p)).not.toContain("à ne pas garder");
    await p.close();
  });

  it("ajoute une branche (A) puis une sous-branche, saisie accentuée", async () => {
    const p = await open();
    await focusTree(p);
    await p.keyboard.press("a");
    await p.keyboard.press("Control+a");
    await p.keyboard.type("Écouter activement");
    await p.keyboard.press("Enter");
    const d = await data(p);
    expect(d.entities.nodes).toHaveLength(5);
    expect(d.entities.nodes.at(-1).label).toBe("Écouter activement");
    expect(d.relations.nodeRelations.at(-1)).toMatchObject({ sourceId: "c1", type: "decompose" });
    await p.keyboard.press("a"); // enfant de la nouvelle branche
    await p.keyboard.press("Enter");
    expect((await data(p)).entities.nodes).toHaveLength(6);
    await p.close();
  });

  it("suppression : dialogue de confirmation, Échap annule, confirmation détache l'objectif (T14) puis Ctrl+Z restaure", async () => {
    const p = await open();
    await focusTree(p);
    await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); // c3 (objectif o2)
    await p.keyboard.press("Delete");
    expect(await p.isVisible("#dlg")).toBe(true);
    expect(await p.textContent("#dlg-text")).toContain("1 objectif(s) lié(s)");
    await p.keyboard.press("Escape");
    expect(await p.isVisible("#dlg")).toBe(false);
    expect((await data(p)).entities.nodes).toHaveLength(4);
    await p.keyboard.press("Delete");
    await p.keyboard.press("Tab"); // Annuler -> Supprimer
    await p.keyboard.press("Enter");
    let d = await data(p);
    expect(d.entities.nodes.map((n: any) => n.id)).toEqual(["c1", "c2", "c4"]);
    expect(d.entities.objectives.find((o: any) => o.id === "o2").nodeIds).toEqual([]);
    await p.keyboard.press("Control+z");
    d = await data(p);
    expect(d.entities.nodes).toHaveLength(4);
    expect(d.entities.objectives.find((o: any) => o.id === "o2").nodeIds).toEqual(["c3"]);
    await p.close();
  });

  it("déplacement sans glisser-déposer : Alt+Haut/Bas réordonne, Alt+Droite/Gauche rétrograde/promeut", async () => {
    const p = await open();
    await focusTree(p);
    await p.keyboard.press("End"); // c4
    await p.keyboard.press("Alt+ArrowUp");
    expect(await labels(p)).toEqual(["Gérer un désaccord professionnel", "Identifier les faits", "Convenir d’une action", "Reformuler sans jugement"]);
    await p.keyboard.press("Alt+ArrowRight"); // devient enfant de c2
    expect((await data(p)).relations.nodeRelations.find((r: any) => r.targetId === "c4").sourceId).toBe("c2");
    await p.keyboard.press("Alt+ArrowLeft"); // remonte au niveau de c2
    expect((await data(p)).relations.nodeRelations.find((r: any) => r.targetId === "c4").sourceId).toBe("c1");
    await p.keyboard.press("Home");
    await p.keyboard.press("Alt+ArrowLeft"); // racine : refusé, annoncé
    await p.waitForFunction(() => document.getElementById("live")!.textContent?.includes("racine"));
    await p.close();
  });

  it("export SVG par bouton : fichier téléchargé, valide, avec texte et légende", async () => {
    const p = await open();
    const [dl] = await Promise.all([p.waitForEvent("download"), p.keyboard.press("Tab").then(() => p.focus("#dl-svg")).then(() => p.keyboard.press("Enter"))]);
    const path = `${ART}/carte-T01.svg`;
    await dl.saveAs(path);
    const svg = readFileSync(path, "utf8");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("Reformuler sans jugement");
    expect(svg).toContain("Légende");
    await p.locator("#svgbox svg").screenshot({ path: `${ART}/carte-T01.png` });
    await p.close();
  });

  it("T06 : 150 nœuds, navigation clavier, repli de la racine, mesures de rendu", async () => {
    const p = await open();
    const t = await p.evaluate((d) => { const t0 = performance.now(); (window as any).__load(d); return performance.now() - t0; }, bigMap(150));
    expect(await p.$$eval("#tree li", (l) => l.length)).toBe(150);
    expect(await p.$$eval("#svgbox [data-node]", (n) => n.length)).toBe(150);
    await p.focus('li[tabindex="0"]');
    const t1 = Date.now();
    for (let i = 0; i < 40; i++) await p.keyboard.press("ArrowDown");
    const keyMs = Date.now() - t1;
    await p.keyboard.press("Home");
    await p.keyboard.press("ArrowLeft");
    expect(await p.$$eval("#tree li", (l) => l.length)).toBe(1);
    await p.locator("#svgbox svg").screenshot({ path: `${ART}/carte-150-repliee.png` });
    console.log(`T06 navigateur : chargement 150 nœuds ${t.toFixed(0)} ms ; 40 flèches ${keyMs} ms`);
    writeFileSync(`${ART}/mesures-T06.json`, JSON.stringify({ chargement150Ms: Math.round(t), quarantePressionsFlecheMs: keyMs }, null, 2));
    expect(t).toBeLessThan(3000);
    await p.close();
  }, 60000);
});
