import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { fresh, goSpace, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const box = (p: Page) => p.locator(".amth").first(); // évaluation e1 : objectif « Distinguer » (niveau 4, Analyser)
const methodsOf = async (p: Page) => (await savedData(p, projectId(p))).entities.assessments[0]?.methods ?? [];
const noHScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

describe("G2-34 modalités d'évaluation selon le niveau visé", () => {
  it("propositions du niveau de l'objectif jugé ; plusieurs choix en un clic, retrait, modalité libre ; enregistré", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const b = box(p);
    expect(await b.locator("p.meta").first().textContent()).toContain("Objectif de niveau « Analyser »");
    await b.getByRole("button", { name: "Étude de cas" }).click();
    await b.getByRole("button", { name: "Analyse de documents" }).click();
    expect(await b.getByRole("button", { name: "Étude de cas" }).getAttribute("aria-pressed")).toBe("true");
    await expect.poll(() => methodsOf(p), { timeout: 8000 }).toEqual(["Étude de cas", "Analyse de documents"]);
    await b.getByRole("button", { name: "Analyse de documents" }).click();
    await b.getByLabel("Autre modalité").fill("Grille d'observation en entreprise");
    await b.getByRole("button", { name: "Ajouter", exact: true }).click();
    expect(await b.getByRole("group", { name: "Vos modalités" }).textContent()).toContain("Grille d'observation en entreprise");
    await expect.poll(() => methodsOf(p), { timeout: 8000 }).toEqual(["Étude de cas", "Grille d'observation en entreprise"]);
  });

  it("modalité sous le niveau : conseil non bloquant (Remplacer), puis « Garder » le retire de la carte mais le laisse dans les Contrôles", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const b = box(p);
    await b.getByLabel("Autre modalité").fill("QCM");
    await b.getByRole("button", { name: "Ajouter", exact: true }).click();
    const adv = b.locator(".madv");
    expect(await adv.textContent()).toContain("plutôt au niveau « Se souvenir »");
    await adv.getByRole("button", { name: "Remplacer par : Étude de cas" }).click();
    await expect.poll(() => methodsOf(p), { timeout: 8000 }).toEqual(["Étude de cas"]);
    expect(await b.locator(".madv").count()).toBe(0);
    await b.getByRole("button", { name: "Étude de cas" }).click(); // retirée
    await b.getByLabel("Autre modalité").fill("Vrai ou faux");
    await b.getByRole("button", { name: "Ajouter", exact: true }).click();
    await b.locator(".madv").getByRole("button", { name: "Garder « Vrai ou faux »" }).click();
    expect(await b.locator(".madv").count()).toBe(0);
    await expect.poll(async () => (await savedData(p, projectId(p))).entities.assessments[0].methodsKept, { timeout: 8000 }).toBe(true);
    await goSpace(p, "controles");
    expect(await p.locator("#h-ctrl").locator("xpath=ancestor::section").textContent()).toContain("repose sur « Vrai ou faux », plutôt adapté au niveau 1 (Se souvenir). Proposition : Étude de cas.");
  });

  it("tableau « Quelle modalité pour quel niveau ? » : six niveaux, crédit, fermeture", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    await box(p).getByRole("button", { name: "Quelle modalité pour quel niveau ?" }).click();
    const d = p.locator("dialog.mtable[open]");
    await d.waitFor();
    expect(await d.locator("tbody tr").count()).toBe(6);
    expect(await d.textContent()).toContain("Rédigé par FormaSwift d'après la taxonomie de Bloom révisée");
    await d.getByRole("button", { name: "Fermer" }).click();
    await expect.poll(() => p.locator("dialog.mtable[open]").count()).toBe(0);
  });

  it("programme : mention « Modalités d'évaluation » proposée d'après les évaluations, reprise en un clic, puis le texte est à vous", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    await box(p).getByRole("button", { name: "Étude de cas" }).click();
    await expect.poll(() => methodsOf(p), { timeout: 8000 }).toEqual(["Étude de cas"]);
    await goSpace(p, "export");
    await p.evaluate(() => document.querySelectorAll(".prog details.grp").forEach((d) => { (d as HTMLDetailsElement).open = true; }));
    const prop = p.locator(".mprop");
    expect(await prop.locator(".ptext").textContent()).toBe("Évaluation des acquis : étude de cas (Analyser).");
    await prop.getByRole("button", { name: "Utiliser ce texte" }).click();
    expect(await p.locator("#f-offer-evaluationText").inputValue()).toBe("Évaluation des acquis : étude de cas (Analyser).");
    expect(await p.locator(".mprop").count()).toBe(0);
    await expect.poll(async () => (await savedData(p, projectId(p))).project.offer?.evaluationText, { timeout: 8000 }).toBe("Évaluation des acquis : étude de cas (Analyser).");
  });

  it("mobile 375 px : bloc lisible, puces cliquables, sans défilement horizontal", async () => {
    const p = await fresh(app, { width: 375, height: 800, touch: true });
    await openExample(p, "activites");
    const chip = box(p).getByRole("button", { name: "Étude de cas" });
    await chip.scrollIntoViewIfNeeded();
    expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await chip.click();
    expect(await chip.getAttribute("aria-pressed")).toBe("true");
    expect(await noHScroll(p)).toBe(true);
  });
});
