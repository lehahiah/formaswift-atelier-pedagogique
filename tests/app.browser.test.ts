import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";
import type { Server } from "node:http";
import { playwright, serve, ROOT } from "../scripts/browser.ts";
import { collapseParcours, goSpace } from "./app-helpers.ts";
import { canonicalize, importJson, exportJson, createProject } from "../src/domain/index.ts";

let browser: Browser, server: Server, base: string;
const contexts: BrowserContext[] = [];

beforeAll(async () => {
  ({ url: base, server } = await serve(join(ROOT, "out")));
  browser = await playwright.chromium.launch();
}, 300000);
afterAll(async () => { for (const c of contexts) await c.close(); await browser?.close(); server?.close(); });

async function fresh(): Promise<{ page: Page; ctx: BrowserContext; external: string[] }> {
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1100, height: 900 } });
  contexts.push(ctx);
  const page = await ctx.newPage();
  const external: string[] = [];
  page.on("request", (r) => { if (!r.url().startsWith(base) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) external.push(r.url()); });
  await page.goto(base + "/");
  await page.waitForSelector("h1");
  return { page, ctx, external };
}
const titles = (p: Page) => p.$$eval(".proj h3", (h) => h.map((x) => x.textContent));
const create = async (p: Page, title: string) => {
  await p.getByLabel("Titre du projet").fill(title);
  await p.getByRole("button", { name: "Créer le projet" }).click();
  await p.waitForURL(/\/projet\/\?id=/);
  await p.waitForSelector("h1");
  await collapseParcours(p);
  await goSpace(p, "fiche");
};
const projectId = (p: Page) => new URL(p.url()).searchParams.get("id")!;
const upload = (p: Page, text: string, name = "projet.json") => p.getByLabel("Ouvrir une sauvegarde (fichier téléchargé depuis l'atelier)").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });
async function download(p: Page, click: () => Promise<void>): Promise<string> {
  const [dl] = await Promise.all([p.waitForEvent("download"), click()]);
  const path = await dl.path();
  return readFileSync(path!, "utf8");
}
const rawRecord = (p: Page, id: string) => p.evaluate((i) => new Promise<any>((res, rej) => { const r = indexedDB.open("formaswift-atelier"); r.onsuccess = () => { const g = r.result.transaction("projects").objectStore("projects").get(i); g.onsuccess = () => { r.result.close(); res(g.result); }; g.onerror = () => rej(g.error); }; r.onerror = () => rej(r.error); }), id);

describe("G2-03 accueil et accessibilité de base", () => {
  it("page d'accueil : langue, un seul h1, repères, lien d'évitement, aucune requête externe", async () => {
    const { page, external } = await fresh();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe("fr");
    expect(await page.$$eval("h1", (h) => h.length)).toBe(1);
    for (const role of ["banner", "main", "contentinfo"] as const) expect(await page.getByRole(role).count(), role).toBe(1);
    expect(await page.textContent("footer")).toContain("© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("Aller au contenu");
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("contenu");
    expect(await page.textContent("main")).toContain("Aucun projet pour l'instant");
    expect(external).toEqual([]);
  });

  it("focus visible au clavier sur les boutons et champs", async () => {
    const { page } = await fresh();
    await page.getByLabel("Titre du projet").focus();
    expect(parseFloat(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth))).toBeGreaterThanOrEqual(2);
    await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");
    expect(parseFloat(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth))).toBeGreaterThanOrEqual(2);
  });

  it("stockage indisponible : message explicite, page utilisable", async () => {
    const ctx = await browser.newContext(); contexts.push(ctx);
    await ctx.addInitScript(() => { (indexedDB as any).open = () => { throw new DOMException("denied", "SecurityError"); }; });
    const page = await ctx.newPage();
    await page.goto(base + "/"); await page.waitForSelector("h1");
    await page.waitForSelector("text=stockage local de ce navigateur est indisponible");
    expect(await page.getByRole("button", { name: "Créer le projet" }).isVisible()).toBe(true);
  });
});

describe("G2-03 créer, ouvrir, enregistrer (F01)", () => {
  it("création au clavier seul, puis le projet survit au rechargement et apparaît dans la liste", async () => {
    const { page } = await fresh();
    await page.getByLabel("Titre du projet").focus();
    await page.keyboard.type("Animer une réunion efficace");
    await page.keyboard.press("Tab"); await page.keyboard.type("Réunions trop longues");
    await page.keyboard.press("Tab"); await page.keyboard.type("Managers");
    await page.keyboard.press("Tab"); await page.keyboard.press("Enter");
    await page.waitForURL(/\/projet\/\?id=/);
    await page.waitForSelector(".parcours");
    await collapseParcours(page);
    expect(await page.textContent("h1")).toBe("Animer une réunion efficace");
    expect(await page.textContent("main")).toContain("Aucune activité");
    await page.reload(); await page.waitForSelector("h1"); await goSpace(page, "fiche");
    expect(await page.textContent("h1")).toBe("Animer une réunion efficace");
    expect(await page.getByLabel("Besoin professionnel").inputValue()).toBe("Réunions trop longues");
    await page.goto(base + "/"); await page.waitForSelector(".proj");
    expect(await titles(page)).toEqual(["Animer une réunion efficace"]);
    expect(await page.textContent(".proj")).toContain("1 révision(s)");
  });

  it("titre vide refusé à la création ; message sans exception", async () => {
    const { page } = await fresh();
    await page.getByRole("button", { name: "Créer le projet" }).click();
    // la validation native du navigateur (champ obligatoire) bloque l'envoi : pas de navigation, pas de projet
    expect(await page.getByLabel("Titre du projet").evaluate((e: HTMLInputElement) => e.matches(":invalid"))).toBe(true);
    expect(new URL(page.url()).pathname).toBe("/");
    expect(await titles(page)).toEqual([]);
  });

  it("modification : enregistrement automatique, nouvelle révision, titre vide refusé sans perte", async () => {
    const { page } = await fresh();
    await create(page, "Titre initial");
    await page.getByLabel("Titre", { exact: true }).fill("Titre modifié");
    await page.waitForFunction(() => document.body.textContent?.includes("Enregistré à"));
    await page.reload(); await page.waitForSelector("h1");
    expect(await page.textContent("h1")).toBe("Titre modifié");
    await page.getByLabel("Titre", { exact: true }).fill("   ");
    await page.waitForSelector("text=Le titre ne peut pas être vide");
    await page.reload(); await page.waitForSelector("h1");
    expect(await page.textContent("h1")).toBe("Titre modifié");
    const rec = await rawRecord(page, projectId(page));
    expect(rec.revisions).toBe(2);
    expect(JSON.parse(rec.previous.text).project.title).toBe("Titre initial");
  });

  it("rappel d'export : absent à la création, présent après 3 enregistrements sans export, retiré par l'export", async () => {
    const { page } = await fresh();
    await create(page, "Rappel");
    expect(await page.textContent("main")).not.toContain("Aucune sauvegarde externe");
    for (const t of ["Rappel 2", "Rappel 3"]) {
      await page.getByLabel("Titre", { exact: true }).fill(t);
      // le titre de la page suit la saisie ; l'enregistrement, lui, se constate dans la base
      await expect.poll(async () => JSON.parse((await rawRecord(page, projectId(page))).current.text).project.title, { timeout: 8000 }).toBe(t);
    }
    await page.reload(); await page.waitForSelector("h1");
    expect(await page.textContent("main")).toContain("Aucune sauvegarde externe");
    await goSpace(page, "export"); await download(page, () => page.getByRole("button", { name: "Télécharger une sauvegarde" }).click());
    await page.waitForFunction(() => !document.body.textContent?.includes("Aucune sauvegarde externe"));
  });

  it("projet inconnu : message clair et lien de retour", async () => {
    const { page } = await fresh();
    await page.goto(base + "/projet/?id=inconnu"); await page.waitForSelector("h1");
    expect(await page.textContent("h1")).toBe("Projet introuvable");
    expect(await page.getByRole("link", { name: "Retour à l'accueil" }).isVisible()).toBe(true);
  });

  it("l'exemple s'ouvre en copie indépendante : 3 objectifs, 5 activités, 2 h 00 ; deux ouvertures donnent deux projets", async () => {
    const { page } = await fresh();
    await page.getByRole("button", { name: /Ouvrir l'exemple/ }).click();
    await page.waitForURL(/\/projet\/\?id=/); await page.waitForSelector("dl.sum");
    const dd = await page.$$eval("dl.sum dd", (d) => d.map((x) => x.textContent));
    expect(dd).toEqual(["4", "3", "5", "2", "2 h 00"]); // « Variantes » n'est affiché que s'il y en a plusieurs (audit du 02/12)
    expect(await page.textContent("h1")).toBe("Exemple : Gérer un désaccord professionnel");
    const first = projectId(page);
    await page.goto(base + "/"); await page.getByRole("button", { name: /Ouvrir l'exemple/ }).click();
    await page.waitForURL(/\/projet\/\?id=/);
    expect(projectId(page)).not.toBe(first);
    await page.goto(base + "/"); await page.waitForSelector(".proj");
    expect((await titles(page)).length).toBe(2);
  });

  it("récupération : sauvegarde courante altérée, la révision précédente est restaurée et annoncée", async () => {
    const { page } = await fresh();
    await create(page, "Version A");
    await page.getByLabel("Titre", { exact: true }).fill("Version B");
    await page.waitForFunction(() => document.body.textContent?.includes("Enregistré à"));
    const id = projectId(page);
    await page.evaluate((i) => new Promise<void>((res, rej) => { const r = indexedDB.open("formaswift-atelier"); r.onsuccess = () => { const t = r.result.transaction("projects", "readwrite"); const s = t.objectStore("projects"); const g = s.get(i); g.onsuccess = () => { const rec = g.result; const env = JSON.parse(rec.current.text); env.project.title = "Altéré"; rec.current.text = JSON.stringify(env); s.put(rec); }; t.oncomplete = () => { r.result.close(); res(); }; t.onerror = () => rej(t.error); }; }), id);
    await page.reload(); await page.waitForSelector("h1");
    expect(await page.textContent("h1")).toBe("Version A");
    expect(await page.textContent("[role=alert]")).toContain("version précédente a été restaurée");
  });
});

describe("G2-03 export, import et refus (T08)", () => {
  it("export JSON : enveloppe valide avec somme de contrôle, nom de fichier avec accents, réimportable à l'identique", async () => {
    const { page } = await fresh();
    await page.getByRole("button", { name: /Ouvrir l'exemple/ }).click();
    await page.waitForURL(/\/projet\/\?id=/); await page.waitForSelector("dl.sum");
    let name = "";
    await goSpace(page, "export");
    const text = await (async () => {
      const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger une sauvegarde" }).click()]);
      name = dl.suggestedFilename();
      return readFileSync((await dl.path())!, "utf8");
    })();
    expect(name).toBe("Exemple Gerer un desaccord professionnel.json");
    const env = JSON.parse(text);
    expect(env.schemaVersion).toBe("atelier-0.2");
    expect(env.checksum).toMatch(/^[0-9a-f]{64}$/);
    const r = await importJson(text);
    expect(r.ok).toBe(true);
    // nouvel navigateur vierge : l'import redonne exactement les mêmes données
    const { page: p2 } = await fresh();
    await upload(p2, text);
    await p2.waitForSelector(".proj");
    expect(await titles(p2)).toEqual(["Exemple : Gérer un désaccord professionnel"]);
    const id = env.project.id;
    const rec = await rawRecord(p2, id);
    const again = await importJson(rec.current.text);
    expect(again.ok && r.ok && canonicalize(again.data)).toBe(canonicalize((r as any).data));
  });

  it("T08 : fichiers invalides refusés, projets strictement inchangés", async () => {
    const { page } = await fresh();
    await create(page, "Projet à protéger");
    const id = projectId(page);
    await goSpace(page, "export"); const text = await download(page, () => page.getByRole("button", { name: "Télécharger une sauvegarde" }).click());
    const before = await rawRecord(page, id);
    await page.goto(base + "/"); await page.waitForSelector(".proj");

    const env = JSON.parse(text);
    const orphan = structuredClone(env); orphan.entities.activities.push({ id: "x", sequenceId: "zz", title: "x", durationMin: 5, objectiveIds: [], resourceIds: [] }); delete orphan.checksum;
    const tampered = structuredClone(env); tampered.project.title = "Falsifié";
    const futur = structuredClone(env); futur.schemaVersion = "atelier-9.9";
    const cases: [string, string, RegExp][] = [
      ["JSON malformé", '{"schemaVersion": "atelier-0.2", ', /illisible/],
      ["lien orphelin", JSON.stringify(orphan), /introuvable/],
      ["somme de contrôle fausse", JSON.stringify(tampered), /Somme de contrôle invalide/],
      ["version inconnue", JSON.stringify(futur), /inconnue/],
      ["pas un projet", '{"a": 1}', /schemaVersion absent/],
    ];
    for (const [name, content, msg] of cases) {
      await upload(page, content);
      await page.waitForSelector("[role=alert]");
      expect(await page.textContent("[role=alert]"), name).toMatch(msg);
      expect(await page.textContent("[role=alert]"), name).toContain("Rien n'a été modifié");
      expect(await titles(page), name).toEqual(["Projet à protéger"]);
      expect(await rawRecord(page, id), name).toEqual(before);
    }
  });

  it("T08 : un fichier trop volumineux est refusé avant lecture", async () => {
    const { page } = await fresh();
    await page.getByLabel("Ouvrir une sauvegarde (fichier téléchargé depuis l'atelier)").setInputFiles({ name: "enorme.json", mimeType: "application/json", buffer: Buffer.alloc(6 * 1024 * 1024, 32) });
    await page.waitForSelector("[role=alert]");
    expect(await page.textContent("[role=alert]")).toContain("dépasse 5 Mo");
  });

  it("import d'un projet déjà présent : dialogue ; Échap annule, Remplacer garde la révision précédente, copie crée un projet", async () => {
    const { page } = await fresh();
    await create(page, "Original");
    const id = projectId(page);
    await goSpace(page, "export"); const text = await download(page, () => page.getByRole("button", { name: "Télécharger une sauvegarde" }).click());
    await page.goto(base + "/"); await page.waitForSelector(".proj");
    await upload(page, text);
    await page.waitForSelector("dialog[open]");
    await page.keyboard.press("Escape");
    expect(await page.locator("dialog[open]").count()).toBe(0);
    expect((await rawRecord(page, id)).revisions).toBe(1);
    await upload(page, text);
    await page.waitForSelector("dialog[open]");
    await page.locator("dialog button", { hasText: "Remplacer" }).click();
    await page.waitForSelector("text=importé");
    const rec = await rawRecord(page, id);
    expect(rec.revisions).toBe(2);
    expect(rec.previous).toBeTruthy();
    await upload(page, text);
    await page.waitForSelector("dialog[open]");
    await page.locator("dialog button", { hasText: "Importer comme copie" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".proj").length === 2);
    expect((await titles(page)).sort()).toEqual(["Original", "Original (importé)"]);
  });

  it("un export d'un autre navigateur ou d'une ancienne version (atelier-0.1) s'importe et est converti", async () => {
    const { page } = await fresh();
    await upload(page, readFileSync(join(ROOT, "fixtures/T01_atelier-0.1.json"), "utf8"));
    await page.waitForSelector("text=converti sans perte");
    expect(await titles(page)).toEqual(["Gérer un désaccord professionnel"]);
  });
});

describe("G2-03 dupliquer et supprimer (T14)", () => {
  it("duplication : nouveau projet avec de nouveaux identifiants, contenu identique, source intacte", async () => {
    const { page } = await fresh();
    await page.getByRole("button", { name: /Ouvrir l'exemple/ }).click();
    await page.waitForURL(/\/projet\/\?id=/); await page.waitForSelector("dl.sum");
    const srcId = projectId(page);
    await page.goto(base + "/"); await page.waitForSelector(".proj");
    await page.getByRole("button", { name: "Dupliquer" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".proj").length === 2);
    const ids = (await page.$$eval(".proj .row button", () => [] as string[]));
    void ids;
    const all = await page.evaluate(() => new Promise<any[]>((res) => { const r = indexedDB.open("formaswift-atelier"); r.onsuccess = () => { const g = r.result.transaction("projects").objectStore("projects").getAll(); g.onsuccess = () => { r.result.close(); res(g.result); }; }; }));
    expect(all).toHaveLength(2);
    const [a, b] = all.map((r) => JSON.parse(r.current.text));
    const idsOf = (e: any) => new Set<string>([e.project.id, ...Object.values(e.entities).flat().map((x: any) => x.id).filter(Boolean)]);
    const shared = [...idsOf(a)].filter((i) => idsOf(b).has(i));
    expect(shared).toEqual([]);
    expect(a.entities.activities.map((x: any) => [x.title, x.durationMin])).toEqual(b.entities.activities.map((x: any) => [x.title, x.durationMin]));
    expect((await titles(page)).some((t) => t!.endsWith("(copie)"))).toBe(true);
    expect(all.some((r) => r.id === srcId)).toBe(true);
  });

  it("T14 suppression : avertissement avec le nombre de révisions, Échap annule, confirmation supprime, Annuler restaure à l'identique", async () => {
    const { page } = await fresh();
    await create(page, "À supprimer");
    const id = projectId(page);
    await page.getByLabel("Titre", { exact: true }).fill("À supprimer v2");
    await page.waitForFunction(() => document.body.textContent?.includes("Enregistré à"));
    await page.goto(base + "/"); await page.waitForSelector(".proj");
    const before = await rawRecord(page, id);
    await page.getByRole("button", { name: "Supprimer" }).click();
    await page.waitForSelector("dialog[open]");
    expect(await page.textContent("dialog")).toContain("2 révision(s)");
    await page.keyboard.press("Escape");
    expect(await titles(page)).toEqual(["À supprimer v2"]);
    await page.getByRole("button", { name: "Supprimer" }).click();
    await page.locator("dialog button", { hasText: "Supprimer" }).click();
    await page.waitForSelector("text=Annuler la suppression");
    await expect.poll(() => titles(page), { timeout: 5000 }).toEqual([]); // le message précède la fin du rafraîchissement de la liste
    expect(await rawRecord(page, id)).toBeUndefined();
    await page.getByRole("button", { name: "Annuler la suppression" }).click();
    await page.waitForSelector(".proj");
    expect(await titles(page)).toEqual(["À supprimer v2"]);
    expect(await rawRecord(page, id)).toEqual(before);
  });
});

describe("G2-03 poids de l'application", () => {
  it("JavaScript de l'export statique mesuré (gzip) : premier chargement sous 400 Ko, bibliothèques à la demande comptées à part, sans Zod complet", () => {
    const dir = join(ROOT, "out/_next/static");
    // « à la demande » : les morceaux de bibliothèques que l'application ne télécharge qu'au clic (Word : docx ; lecture des PDF : pdf.js), jamais au chargement d'une page
    let bytes = 0, initial = 0, word = 0, pdf = 0, zodClassic = 0;
    const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith(".js")) {
      const b = readFileSync(p); const g = gzipSync(b).length; const t = b.toString("latin1"); bytes += b.length;
      if (t.includes("InvalidPDFException")) pdf += g; else if (t.includes("word/document.xml")) word += g; else initial += g;
      if (b.includes("zod/v4/classic")) zodClassic++;
    } } };
    walk(dir);
    mkdirSync(join(ROOT, "reports"), { recursive: true });
    writeFileSync(join(ROOT, "reports/g2-03-app-bundle.json"), JSON.stringify({ octetsJsMinifies: bytes, octetsJsGzipPremierChargement: initial, octetsJsGzipWordALaDemande: word, octetsJsGzipPdfALaDemande: pdf, fichiersAvecZodComplet: zodClassic }, null, 2) + "\n");
    expect(zodClassic).toBe(0);
    expect(initial).toBeLessThan(400 * 1024);
    expect(word).toBeGreaterThan(0); expect(pdf).toBeGreaterThan(0); // les deux bibliothèques sont bien isolées dans leurs morceaux
    expect(word + pdf).toBeLessThan(300 * 1024);
  });
});
void exportJson; void createProject;
