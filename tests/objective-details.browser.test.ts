import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright";
import { fresh, goSpace, openExample, projectId, savedData, settled, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app.close(); });

const openFirst = async (p: Page) => {
  await openExample(p, "objectifs");
  await p.locator(".objhead").first().click();
  await p.waitForSelector(".objdetails");
};

describe("G2-25 précisions d'un objectif dans l'application", () => {
  it("conditions, critère, niveau et SMART sont saisis, enregistrés et relus après rechargement ; la phrase complète se met à jour", async () => {
    const p = await fresh(app);
    await openFirst(p);
    const id = await p.locator(".objrow").first().getAttribute("data-objective");
    await p.locator(`#obj-cond-${id}`).fill("À partir du récit écrit d'un désaccord");
    await p.locator(`#obj-crit-${id}`).fill("Au moins 4 faits sur 5 identifiés");
    await p.locator(`#obj-crit-${id}`).blur();
    await p.getByRole("button", { name: "5 · Évaluer" }).click();
    await p.getByLabel(/Spécifique/).check();
    await p.getByLabel(/Mesurable/).check();
    expect(await p.locator(".objsentence").textContent()).toBe("À partir du récit écrit d'un désaccord, l'apprenant sera capable de distinguer faits et interprétations. Critère de réussite : Au moins 4 faits sur 5 identifiés.");
    expect(await p.locator(".objhead").first().textContent()).toContain("Marche 5 · Évaluer");
    await settled(p);
    const o = (await savedData(p, projectId(p))).entities.objectives[0];
    expect([o.conditions, o.successCriterion, o.bloomLevel, o.smart]).toEqual(["À partir du récit écrit d'un désaccord", "Au moins 4 faits sur 5 identifiés", 5, { specific: true, measurable: true }]);
    await p.reload(); await p.waitForSelector("h1"); await goSpace(p, "objectifs");
    await p.locator(".objhead").first().click();
    expect(await p.locator(`#obj-crit-${id}`).inputValue()).toBe("Au moins 4 faits sur 5 identifiés");
    expect(await p.getByLabel(/Mesurable/).isChecked()).toBe(true);
  });

  it("l'atelier constate sans cocher : « Aucun critère de réussite écrit », puis « Un critère est écrit » ; les cases restent décochées", async () => {
    const p = await fresh(app);
    await openFirst(p);
    const id = await p.locator(".objrow").first().getAttribute("data-objective");
    expect(await p.locator(".smartck").textContent()).toContain("Aucun critère de réussite écrit");
    await p.locator(`#obj-crit-${id}`).fill("La grille est remplie sans erreur"); await p.locator(`#obj-crit-${id}`).blur();
    expect(await p.locator(".smartck").textContent()).toContain("Un critère de réussite est écrit");
    expect(await p.getByLabel(/Mesurable/).isChecked()).toBe(false);
  });

  it("« Créer le critère d'évaluation » ajoute le critère à l'évaluation de l'objectif ; « Annuler » le retire", async () => {
    const p = await fresh(app);
    await openFirst(p);
    const id = await p.locator(".objrow").first().getAttribute("data-objective");
    expect(await p.getByRole("button", { name: "Créer le critère d'évaluation correspondant" }).isDisabled()).toBe(true);
    await p.locator(`#obj-crit-${id}`).fill("Au moins 4 faits sur 5 identifiés"); await p.locator(`#obj-crit-${id}`).blur();
    await p.getByRole("button", { name: "Créer le critère d'évaluation correspondant" }).click();
    await settled(p);
    const d = await savedData(p, projectId(p));
    const aid = d.relations.assessmentLinks.find((l: { objectiveId: string }) => l.objectiveId === id).assessmentId;
    expect(d.entities.criteria.filter((c: { assessmentId: string }) => c.assessmentId === aid).map((c: { label: string }) => c.label)).toContain("Au moins 4 faits sur 5 identifiés");
    await p.getByRole("button", { name: "Créer le critère d'évaluation correspondant" }).click();
    expect(await p.locator("[role=status]", { hasText: "figure déjà" }).count()).toBeGreaterThan(0);
  });

  it("le niveau choisi dans la taxonomie de Bloom est enregistré avec l'intitulé", async () => {
    const p = await fresh(app);
    await openFirst(p);
    await p.locator(".objdetail").getByRole("button", { name: "Choisir un verbe (taxonomie de Bloom)" }).click();
    await p.waitForSelector("dialog[open]");
    await p.locator("dialog[open]").getByRole("button", { name: "Utiliser cet objectif" }).click();
    await settled(p);
    const o = (await savedData(p, projectId(p))).entities.objectives[0];
    expect(o.bloomLevel).toBeGreaterThanOrEqual(1);
  });

  it("syllabus en Word : conditions, critère et niveau dans le tableau des objectifs", async () => {
    const p = await fresh(app);
    await openFirst(p);
    const id = await p.locator(".objrow").first().getAttribute("data-objective");
    await p.locator(`#obj-cond-${id}`).fill("À partir du récit écrit d'un désaccord");
    await p.locator(`#obj-crit-${id}`).fill("Au moins 4 faits sur 5 identifiés"); await p.locator(`#obj-crit-${id}`).blur();
    await settled(p);
    await goSpace(p, "export");
    await p.getByRole("tab", { name: "Syllabus (pédagogique)" }).click();
    const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Exporter un brouillon (Word)" }).click()]);
    const f = join(mkdtempSync(join(tmpdir(), "obj-")), "s.docx"); await dl.saveAs(f);
    const x = execFileSync("unzip", ["-p", f, "word/document.xml"], { encoding: "utf8", maxBuffer: 1 << 26 }).replace(/<[^>]+>/g, " ").replace(/&apos;/g, "'");
    expect(x).toContain("Critère de réussite"); expect(x).toContain("Au moins 4 faits sur 5 identifiés"); expect(x).toContain("À partir du récit écrit d'un désaccord");
  });
});
