import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BrowserContext, Page } from "playwright";
import type { Server } from "node:http";
import { bundleWeb, playwright, serve, ROOT } from "../scripts/browser.ts";
import { t01 } from "./helpers.ts";
import { addNode, moveNode, renameNode } from "../spikes/mindmap/src/model.ts";
import { canonicalize } from "../spikes/data-model/src/index.ts";

let server: Server, url: string;
const PROFILE = mkdtempSync(join(tmpdir(), "g1-profile-"));
const ART = `${ROOT}/artifacts/g1-05`;
const NOW = "2026-11-30T12:00:00.000Z";

beforeAll(async () => {
  const dir = await bundleWeb("spikes/persistence/web/app.ts", "persistence");
  ({ url, server } = await serve(dir));
  mkdirSync(ART, { recursive: true });
}, 60000);
afterAll(() => { server?.close(); rmSync(PROFILE, { recursive: true, force: true }); });

async function launch(): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await playwright.chromium.launchPersistentContext(PROFILE, { headless: true });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById("status")?.textContent === "prêt");
  return { ctx, page };
}

describe("G1-05 sauvegarde et réversibilité (IndexedDB dans Chromium réel)", () => {
  it("sauvegarde, fermeture complète du navigateur, réouverture : projet restauré à l'identique", async () => {
    const d = t01();
    let { ctx, page } = await launch();
    const saved = await page.evaluate(async (data) => (window as any).__api.saveProject(data, new Date("2026-11-30T12:00:00Z")), d);
    expect(saved).toEqual({ ok: true, revisions: 1 });
    await ctx.close(); // fermeture réelle du contexte persistant

    ({ ctx, page } = await launch());
    const res: any = await page.evaluate(async () => {
      const a = (window as any).__api;
      const r = await a.loadProject("p1");
      return { ok: r.ok, canon: r.ok ? a.canonicalize(r.data) : null, dur: r.ok ? a.computeDuration(r.data) : null, cov: r.ok ? a.computeCoverage(r.data).activities : null, rec: r.recoveredFromPrevious, list: await a.listProjects() };
    });
    expect(res.ok).toBe(true);
    const { canonicalize } = await import("../spikes/data-model/src/index.ts");
    expect(res.canon).toBe(canonicalize(d));
    expect(res.dur.totalMin).toBe(120);
    expect(res.cov).toEqual({ numerator: 3, denominator: 3, value: 1 });
    expect(res.rec).toBe(false);
    expect(res.list).toEqual([{ id: "p1", savedAt: NOW, revisions: 1 }]);
    await ctx.close();
  }, 90000);

  it("deux sauvegardes successives : la révision précédente est conservée", async () => {
    const { ctx, page } = await launch();
    const d2 = t01();
    d2.project.title = "Gérer un désaccord professionnel (v2)";
    const r: any = await page.evaluate(async (data) => (window as any).__api.saveProject(data, new Date("2026-11-30T13:00:00Z")), d2);
    expect(r).toEqual({ ok: true, revisions: 2 });
    const rec: any = await page.evaluate(() => (window as any).__api.__rawGet("p1"));
    expect(JSON.parse(rec.previous.text).project.title).toBe("Gérer un désaccord professionnel");
    expect(JSON.parse(rec.current.text).project.title).toContain("(v2)");
    await ctx.close();
  }, 60000);

  it("révision courante altérée : détectée, révision précédente restaurée, enregistrement altéré conservé", async () => {
    const { ctx, page } = await launch();
    await page.evaluate(async () => {
      const a = (window as any).__api;
      const rec = await a.__rawGet("p1");
      const env = JSON.parse(rec.current.text);
      env.project.title = "Altéré à la main";
      rec.current.text = JSON.stringify(env); // somme de contrôle désormais fausse
      await a.__rawPut(rec);
    });
    const r: any = await page.evaluate(async () => { const x = await (window as any).__api.loadProject("p1"); return { ok: x.ok, rec: x.recoveredFromPrevious, title: x.ok ? x.data.project.title : null, w: x.ok ? x.warnings.map((w: any) => w.code) : null }; });
    expect(r.ok).toBe(true);
    expect(r.rec).toBe(true);
    expect(r.title).toBe("Gérer un désaccord professionnel");
    expect(r.w).toContain("REVISION_PRECEDENTE");
    const kept: any = await page.evaluate(() => (window as any).__api.__rawGet("p1"));
    expect(JSON.parse(kept.current.text).project.title).toBe("Altéré à la main"); // rien n'a été supprimé
    await ctx.close();
  }, 60000);

  it("enregistrement corrompu sans révision précédente : refus explicite, enregistrement conservé", async () => {
    const { ctx, page } = await launch();
    const r: any = await page.evaluate(async () => {
      const a = (window as any).__api;
      await a.__rawPut({ id: "corrompu", current: { text: '{"schemaVersion":"atelier-0.1", "project":', savedAt: "x" }, revisions: 1 });
      const x = await a.loadProject("corrompu");
      const still = await a.__rawGet("corrompu");
      return { ok: x.ok, code: x.errors?.[0]?.code, kept: x.recordKept, still: !!still };
    });
    expect(r).toEqual({ ok: false, code: "JSON_MALFORME", kept: true, still: true });
    await ctx.close();
  }, 60000);

  it("version de schéma incompatible : refusée, enregistrement original conservé", async () => {
    const { ctx, page } = await launch();
    const r: any = await page.evaluate(async () => {
      const a = (window as any).__api;
      const text = JSON.stringify({ schemaVersion: "atelier-9.9", project: {} });
      await a.__rawPut({ id: "futur", current: { text, savedAt: "x" }, revisions: 1 });
      const x = await a.loadProject("futur");
      const still = await a.__rawGet("futur");
      return { ok: x.ok, code: x.errors?.[0]?.code, intact: still.current.text === text };
    });
    expect(r).toEqual({ ok: false, code: "VERSION_INCOMPATIBLE", intact: true });
    await ctx.close();
  }, 60000);

  it("erreur de stockage (quota simulé) : sauvegarde refusée proprement, ancien état intact", async () => {
    const { ctx, page } = await launch();
    const before: any = await page.evaluate(() => (window as any).__api.__rawGet("p1"));
    const d = t01();
    const r2: any = await page.evaluate(async (data) => {
      const a = (window as any).__api;
      const orig = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function () { throw new DOMException("quota", "QuotaExceededError"); };
      try { return await a.saveProject(data); } finally { IDBObjectStore.prototype.put = orig; }
    }, d);
    expect(r2.ok).toBe(false);
    expect(r2.code).toBe("STOCKAGE_ERREUR");
    expect(r2.message).toContain("état précédent est conservé");
    const after: any = await page.evaluate(() => (window as any).__api.__rawGet("p1"));
    expect(after).toEqual(before);
    await ctx.close();
  }, 60000);

  it("stockage indisponible (IndexedDB inaccessible) : erreur explicite, aucune exception non gérée", async () => {
    const { ctx, page } = await launch();
    const d = t01();
    const r: any = await page.evaluate(async (data) => {
      const a = (window as any).__api;
      const orig = indexedDB.open.bind(indexedDB);
      (indexedDB as any).open = () => { throw new DOMException("denied", "SecurityError"); };
      try { return { save: await a.saveProject(data), load: await a.loadProject("p1") }; } finally { (indexedDB as any).open = orig; }
    }, d);
    expect(r.save.code).toBe("STOCKAGE_INDISPONIBLE");
    expect(r.load.ok).toBe(false);
    expect(r.load.errors[0].code).toBe("STOCKAGE_INDISPONIBLE");
    await ctx.close();
  }, 60000);

  it("projet invalide : sauvegarde refusée avant toute écriture", async () => {
    const { ctx, page } = await launch();
    const bad = t01();
    bad.entities.activities[0]!.objectiveIds.push("o99");
    const before: any = await page.evaluate(() => (window as any).__api.__rawGet("p1"));
    const r: any = await page.evaluate(async (data) => (window as any).__api.saveProject(data), bad);
    expect(r).toMatchObject({ ok: false, code: "PROJET_INVALIDE" });
    expect(r.errors.map((e: any) => e.code)).toContain("REFERENCE_ORPHELINE");
    expect(await page.evaluate(() => (window as any).__api.__rawGet("p1"))).toEqual(before);
    await ctx.close();
  }, 60000);

  it("export JSON, import dans un profil vierge : aller-retour sans perte ; import invalide ne touche à rien ; remplacement explicite", async () => {
    const { ctx, page } = await launch();
    const text: string = await page.evaluate(async () => { const a = (window as any).__api; return (await a.loadProject("p1")).ok ? a.exportJson((await a.loadProject("p1")).data, "g1-spike", new Date("2026-11-30T14:00:00Z")) : ""; });
    expect(text.length).toBeGreaterThan(1000);
    writeFileSync(`${ART}/T01-export.json`, text);
    await ctx.close();

    const fresh = mkdtempSync(join(tmpdir(), "g1-profile2-"));
    const ctx2 = await playwright.chromium.launchPersistentContext(fresh, { headless: true });
    const p2 = await ctx2.newPage();
    await p2.goto(url);
    await p2.waitForFunction(() => document.getElementById("status")?.textContent === "prêt");
    const imp: any = await p2.evaluate(async (t) => (window as any).__api.importIntoStore(t), text);
    expect(imp).toMatchObject({ ok: true, id: "p1", replaced: false });
    const dup: any = await p2.evaluate(async (t) => (window as any).__api.importIntoStore(t), text);
    expect(dup.ok).toBe(false);
    expect(dup.errors[0].code).toBe("PROJET_EXISTANT");
    const tampered = text.replace("Gérer un désaccord professionnel", "Titre falsifié");
    const bad: any = await p2.evaluate(async (t) => (window as any).__api.importIntoStore(t, { replace: true }), tampered);
    expect(bad.ok).toBe(false);
    expect(bad.errors[0].code).toBe("SOMME_DE_CONTROLE");
    const rep: any = await p2.evaluate(async (t) => (window as any).__api.importIntoStore(t, { replace: true }), text);
    expect(rep).toMatchObject({ ok: true, replaced: true });
    const { importJson, canonicalize } = await import("../spikes/data-model/src/index.ts");
    const orig = await importJson(text);
    const got: any = await p2.evaluate(async () => { const a = (window as any).__api; const r = await a.loadProject("p1"); return a.canonicalize(r.data); });
    expect(orig.ok && canonicalize(orig.data)).toBe(got);
    await ctx2.close();
    rmSync(fresh, { recursive: true, force: true });
  }, 90000);

  it("carte modifiée par les opérations métier (ajout, déplacement, renommage), sauvegardée, navigateur fermé, restaurée à l'identique", async () => {
    let d = t01();
    const steps = [addNode(d, "c1", "Écouter activement", "k9")];
    d = (steps[0] as any).data;
    d = (moveNode(d, "k9", "c2") as any).data;
    d = (renameNode(d, "c3", "Reformuler avec neutralité") as any).data;
    d.project.id = "p-carte";
    let { ctx, page } = await launch();
    expect(await page.evaluate(async (data) => (window as any).__api.saveProject(data, new Date("2026-11-30T15:00:00Z")), d)).toMatchObject({ ok: true, revisions: 1 });
    await ctx.close();
    ({ ctx, page } = await launch());
    const got: string = await page.evaluate(async () => { const a = (window as any).__api; const r = await a.loadProject("p-carte"); return r.ok ? a.canonicalize(r.data) : "ERREUR"; });
    expect(got).toBe(canonicalize(d));
    expect(JSON.parse(got).relations.nodeRelations.some((r: any) => r.sourceId === "c2" && r.targetId === "k9")).toBe(true);
    await ctx.close();
  }, 90000);

  it("rappel d'export JSON et informations de stockage (informatif)", async () => {
    const { ctx, page } = await launch();
    const r: any = await page.evaluate(async () => {
      const a = (window as any).__api;
      return {
        none: a.exportReminder(null, 0), first: a.exportReminder(null, 3),
        old: a.exportReminder("2026-11-01T00:00:00Z", 1, new Date("2026-11-30T00:00:00Z")),
        recent: a.exportReminder("2026-11-29T00:00:00Z", 1, new Date("2026-11-30T00:00:00Z")),
        many: a.exportReminder("2026-11-29T00:00:00Z", 25, new Date("2026-11-30T00:00:00Z")),
        info: await a.storageInfo(),
      };
    });
    expect(r.none).toBeNull();
    expect(r.first).toContain("exportez");
    expect(r.old).toContain("ancienne");
    expect(r.recent).toBeNull();
    expect(r.many).toContain("ancienne");
    writeFileSync(`${ART}/stockage-info.json`, JSON.stringify(r.info, null, 2));
    console.log("storageInfo", JSON.stringify(r.info));
    await ctx.close();
  }, 60000);
});
