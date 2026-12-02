import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { fresh, goSpace, openExample, projectId, savedData, settled, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app.close(); });

const SAMPLE = "Bloc de compétences 2 : Conduire une réunion d'équipe\nC2.1 Préparer la réunion\n- Identifier les participants et l'objectif de la réunion\n- Formuler un ordre du jour réaliste\nC2.2 Animer les échanges\n- Reformuler les positions exprimées\n- Synthétiser les décisions prises\n- Savoir gérer les tensions\nCritères d'évaluation : l'ordre du jour est transmis 48 h avant ; chaque décision est notée avec un responsable et une échéance ; les prises de parole sont réparties.";
const analyze = async (p: Page, text = SAMPLE, name = "Référentiel fictif") => {
  await p.getByRole("button", { name: "Importer un référentiel" }).click();
  await p.locator("#ref-name").fill(name);
  await p.locator("#ref-text").fill(text);
  await p.getByRole("button", { name: "Analyser le texte" }).click();
};
const nodeCount = (p: Page) => p.locator("ul[role=tree] li").count();

describe("G2-27 import d'un référentiel dans l'application", () => {
  it("parcours complet : texte collé, relecture, aperçu, ajout ; carte, objectifs et critères reçoivent les éléments retenus", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    const before = await nodeCount(p);
    await analyze(p);
    await p.waitForSelector("text=Relisez ce que l'application a trouvé");
    expect(await p.locator(".refit").count()).toBe(11);
    expect(await p.locator(".refsteps li[aria-current=step]").textContent()).toContain("2. Relecture");
    // une phrase d'origine est montrée, et le verbe « savoir » est signalé
    expect(await p.locator(".refit", { hasText: "Gérer les tensions" }).textContent()).toContain("savoir");
    await p.getByLabel("Retenir : Les prises de parole sont réparties").uncheck();
    expect(await p.getByText("10 retenus sur 11").count()).toBe(1);
    await p.locator("textarea[aria-label='Texte retenu, Objectifs (verbe d\\'action)']").first().fill("Lister les participants");
    await p.getByRole("button", { name: "Voir ce qui sera ajouté" }).click();
    expect(await p.locator(".refbody").textContent()).toContain("Référentiel : Référentiel fictif");
    await p.getByRole("button", { name: "Ajouter au projet" }).click();
    await p.waitForSelector("text=Import terminé");
    expect(await nodeCount(p)).toBe(before + 4);
    await settled(p);
    const d = await savedData(p, projectId(p));
    expect(d.entities.objectives.some((o: { label: string }) => o.label === "Lister les participants")).toBe(true);
    expect(d.entities.criteria.filter((c: { label: string }) => /ordre du jour est transmis|chaque décision/i.test(c.label))).toHaveLength(2);
    expect(JSON.stringify(d)).not.toContain("Prises de parole");
    expect(JSON.stringify(d)).not.toContain("Bloc de compétences 2"); // le texte collé n'est pas conservé
    expect(d.project.internalNote).toContain("Importé du référentiel « Référentiel fictif »");
    await goSpace(p, "objectifs");
    expect(await p.locator("#h-objectifs").locator("xpath=..").textContent()).toContain("Reformuler les positions exprimées");
  });

  it("« Annuler » défait tout l'ajout d'un seul geste, puis « Rétablir » le rend", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    const before = await nodeCount(p);
    await analyze(p);
    await p.getByRole("button", { name: "Voir ce qui sera ajouté" }).click();
    await p.getByRole("button", { name: "Ajouter au projet" }).click();
    await p.waitForSelector("text=Import terminé");
    expect(await nodeCount(p)).toBe(before + 4);
    await p.getByRole("button", { name: "Annuler", exact: true }).click();
    expect(await nodeCount(p)).toBe(before);
    await goSpace(p, "objectifs");
    expect(await p.locator("#h-objectifs").locator("xpath=..").textContent()).not.toContain("Reformuler les positions exprimées");
    await goSpace(p, "carte");
    await p.getByRole("button", { name: "Rétablir", exact: true }).click();
    expect(await nodeCount(p)).toBe(before + 4);
  });

  it("nom manquant ou texte sans élément reconnu : un message clair, rien n'est ajouté", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    const before = await nodeCount(p);
    await p.getByRole("button", { name: "Importer un référentiel" }).click();
    await p.locator("#ref-text").fill(SAMPLE);
    await p.getByRole("button", { name: "Analyser le texte" }).click();
    expect(await p.locator(".refimp [role=alert]").textContent()).toContain("nom du référentiel");
    await p.locator("#ref-name").fill("Réf"); await p.locator("#ref-text").fill("Une phrase sans structure.");
    await p.getByRole("button", { name: "Analyser le texte" }).click();
    expect(await p.locator(".refimp [role=alert]").textContent()).toContain("Rien n'a été reconnu");
    expect(await nodeCount(p)).toBe(before);
  });

  it("tout décocher désactive la suite ; clavier : les cases et champs ont un nom accessible", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    await analyze(p);
    for (const box of await p.locator(".refit input[type=checkbox]").all()) await box.uncheck();
    expect(await p.getByRole("button", { name: "Voir ce qui sera ajouté" }).isDisabled()).toBe(true);
    const unnamed = await p.locator(".refit input, .refit textarea").evaluateAll((els) => els.filter((e) => !e.getAttribute("aria-label")).length);
    expect(unnamed).toBe(0);
  });

  it("sur téléphone : aucun défilement horizontal pendant la relecture", async () => {
    const p = await fresh(app, { width: 390, height: 800, touch: true });
    await openExample(p, "carte");
    await analyze(p);
    await p.waitForSelector(".refit");
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
