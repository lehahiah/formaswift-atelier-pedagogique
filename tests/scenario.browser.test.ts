import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { collapseParcours, createProject, fresh, goSpace, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const side = (p: Page) => p.locator("aside.sc-side");
const act = (p: Page, title: string) => p.locator(".sc-act").filter({ has: p.locator(`input[value="${title}"]`) });
const mention = (p: Page, label: string) => side(p).locator("ul.ml li", { hasText: label }).locator(".chip").textContent();
const saved = async (p: Page) => savedData(p, projectId(p));
const acts = async (p: Page) => (await saved(p)).entities.activities as any[];
const typeFocused = async (p: Page, text: string) => { await p.locator(":focus").fill(text); await p.keyboard.press("Enter"); };
const byTitle = async (p: Page, t: string) => (await acts(p)).find((a) => a.title === t);

describe("G2-22 suite : éditeur du déroulé (espace Activités)", () => {
  it("l'exemple s'affiche : deux séquences, cinq activités, durée connue, lieu et format à préciser, rien n'est supposé", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    expect(await p.locator(".sc-seq[data-sequence]").count()).toBe(2);
    expect(await p.locator(".sc-act").count()).toBe(5);
    expect(await side(p).locator(".big").first().textContent()).toBe("2 h 00");
    expect(await side(p).textContent()).toContain("Toutes les durées sont connues");
    expect(await mention(p, "Durée")).toBe("Présent");
    expect(await mention(p, "Modalités pédagogiques")).toBe("Manquant"); // lieu inconnu : jamais supposé
    expect(await mention(p, "Méthodes mobilisées")).toBe("Manquant");
    expect(await mention(p, "Modalités d'évaluation")).toBe("Partiel"); // la sanction éventuelle se précise dans l'export
    expect(await side(p).textContent()).toContain("Le format de l'activité « Simulation guidée » est à préciser");
    expect(await p.getByRole("link", { name: /Activités/ }).count()).toBeGreaterThan(0); // l'espace est dans le menu
  });

  it("renseigner lieu et format de chaque activité alimente le programme : modalités et méthodes passent à « Présent », et l'export les reprend", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const fmts: Record<string, string> = { "Positionnement et analyse": "individuel", "Tri de faits et interprétations": "groupe", "Simulation guidée": "situation", "Simulation intégrée et feedback": "situation", "Synthèse et plan d’action": "apport" };
    for (const [t, f] of Object.entries(fmts)) {
      await act(p, t).getByLabel("Format de l'activité").selectOption(f);
      await act(p, t).getByLabel("Lieu").selectOption("presentiel");
    }
    expect(await mention(p, "Modalités pédagogiques")).toBe("Présent");
    expect(await mention(p, "Méthodes mobilisées")).toBe("Présent");
    await expect.poll(async () => (await byTitle(p, "Simulation guidée"))?.format, { timeout: 8000 }).toBe("situation");
    expect((await byTitle(p, "Simulation guidée")).location).toBe("presentiel");
    expect(await side(p).textContent()).toContain("Mise en situation 1 h 05"); // 30 + 35 min
    await goSpace(p, "export");
    const doc = await p.locator(".paper").first().textContent();
    expect(doc).toContain("Modalités : présentiel");
    expect(doc).toContain("mises en situation (65 min)");
    expect(doc).toContain("apports théoriques (10 min)");
    await p.getByRole("tab", { name: /Syllabus/ }).click();
    expect(await p.locator(".paper table", { hasText: "Format" }).first().textContent()).toContain("Mise en situation"); // tableau du plan développé (le premier est celui des objectifs depuis G2-25)
  });

  it("ajouter une activité : saisie du titre prête, aucune donnée inventée, objectif à relier, enregistrée", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    await p.locator(".sc-seq[data-sequence]").nth(1).getByRole("button", { name: "+ Ajouter une activité" }).click();
    await expect.poll(() => p.evaluate(() => document.activeElement?.id.startsWith("act-"))).toBe(true);
    expect(await p.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe("Nouvelle activité");
    await typeFocused(p, "Débrief collectif");
    await expect.poll(async () => (await byTitle(p, "Débrief collectif"))?.title, { timeout: 8000 }).toBe("Débrief collectif");
    const a = await byTitle(p, "Débrief collectif");
    expect(a.durationMin).toBeNull(); expect(a.format ?? null).toBeNull(); expect(a.location ?? null).toBeNull();
    expect(await side(p).textContent()).toContain("L'activité « Débrief collectif » n'est reliée à aucun objectif");
    await act(p, "Débrief collectif").locator("button.tg").first().click();
    expect(await side(p).textContent()).not.toContain("L'activité « Débrief collectif » n'est reliée à aucun objectif");
    expect(await side(p).locator(".big").first().textContent()).toBe("2 h 00");
    expect(await side(p).textContent()).toContain("1 activité(s) sans durée : le total est partiel");
  });

  it("durée : entier positif, vide = inconnue, refus d'une valeur négative sans rien changer", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const d = act(p, "Simulation guidée").getByLabel("Durée en minutes");
    await d.fill("45"); await d.press("Enter");
    await expect.poll(async () => (await byTitle(p, "Simulation guidée"))?.durationMin, { timeout: 8000 }).toBe(45);
    expect(await side(p).locator(".big").first().textContent()).toBe("2 h 15");
    await d.fill("-5"); await d.press("Enter");
    expect(await p.locator("[role=status]", { hasText: "nombre entier" }).count()).toBeGreaterThan(0);
    expect((await byTitle(p, "Simulation guidée")).durationMin).toBe(45);
    await act(p, "Simulation guidée").getByLabel("Durée en minutes").fill(""); await act(p, "Simulation guidée").getByLabel("Durée en minutes").press("Enter");
    await expect.poll(async () => (await byTitle(p, "Simulation guidée"))?.durationMin, { timeout: 8000 }).toBeNull();
    expect(await side(p).textContent()).toContain("sans durée");
  });

  it("à distance : la synchronisation apparaît, la barre des modalités la montre ; quitter la distance l'efface", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const a = act(p, "Positionnement et analyse");
    expect(await a.getByLabel("Synchronisation").count()).toBe(0);
    await a.getByLabel("Lieu").selectOption("distance");
    await a.getByLabel("Synchronisation").selectOption("asynchrone");
    expect(await side(p).textContent()).toContain("distance asynchrone 0 h 20");
    await expect.poll(async () => (await byTitle(p, "Positionnement et analyse"))?.synchronization, { timeout: 8000 }).toBe("asynchrone");
    await a.getByLabel("Lieu").selectOption("presentiel");
    expect(await a.getByLabel("Synchronisation").count()).toBe(0);
    await expect.poll(async () => (await byTitle(p, "Positionnement et analyse"))?.synchronization ?? null, { timeout: 8000 }).toBeNull();
  });

  it("monter, descendre, changer de séquence au bord ; refus aux extrémités ; identifiants conservés", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const titles = () => p.$$eval(".sc-act input[aria-label=\"Titre de l'activité\"]", (i) => i.map((x) => (x as HTMLInputElement).value));
    const ids = (await acts(p)).map((a) => a.id).sort();
    expect(await p.getByRole("button", { name: "Monter l'activité « Positionnement et analyse »" }).isDisabled()).toBe(true);
    expect(await p.getByRole("button", { name: "Descendre l'activité « Synthèse et plan d’action »" }).isDisabled()).toBe(true);
    await p.getByRole("button", { name: "Descendre l'activité « Tri de faits et interprétations »" }).click(); // dernière de la séquence 1 : passe dans la séquence 2
    expect(await p.locator(".sc-seq[data-sequence]").nth(0).locator(".sc-act").count()).toBe(1);
    expect(await p.locator(".sc-seq[data-sequence]").nth(1).locator(".sc-act").count()).toBe(4);
    expect((await titles())[1]).toBe("Tri de faits et interprétations");
    await p.getByRole("button", { name: "Monter l'activité « Tri de faits et interprétations »" }).click();
    expect(await p.locator(".sc-seq[data-sequence]").nth(0).locator(".sc-act").count()).toBe(2);
    await expect.poll(async () => (await acts(p)).map((a) => a.id).sort(), { timeout: 8000 }).toEqual(ids);
  });

  it("supprimer une activité : notice, l'évaluation qui la suivait devient autonome (jamais supprimée) ; Annuler restaure tout", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const before = await saved(p);
    await act(p, "Tri de faits et interprétations").getByRole("button", { name: /Supprimer l'activité/ }).click();
    expect(await p.locator("[role=status]", { hasText: "deviennent autonomes" }).count()).toBeGreaterThan(0);
    expect(await p.locator(".sc-act").count()).toBe(4);
    expect(await p.locator(".sc-ev").count()).toBe(2); // les deux évaluations sont toujours là
    await expect.poll(async () => (await saved(p)).entities.assessments.filter((e: any) => e.activityIds.length === 0).length, { timeout: 8000 }).toBe(1);
    await p.getByRole("button", { name: "Annuler", exact: true }).first().click();
    await expect.poll(async () => JSON.stringify((await saved(p)).entities.assessments), { timeout: 8000 }).toBe(JSON.stringify(before.entities.assessments));
    expect(await p.locator(".sc-act").count()).toBe(5);
  });

  it("évaluations : ajouter, choisir l'activité, objectifs jugés, critère prêt à saisir, critère vide supprimé, couverture qui suit", async () => {
    const p = await fresh(app);
    await createProject(p, "Éval", "objectifs");
    await p.getByLabel("Nouvel objectif").fill("Distinguer des faits");
    await p.getByRole("button", { name: "Ajouter l'objectif" }).click();
    await goSpace(p, "activites");
    await p.getByRole("button", { name: "+ Ajouter une séquence" }).click();
    await typeFocused(p, "Analyser");
    await p.getByRole("button", { name: "+ Ajouter une activité" }).click();
    await typeFocused(p, "Tri");
    await p.locator(".sc-act").first().locator("button.tg").first().click();
    expect(await side(p).textContent()).toContain("n'a aucune évaluation avec critère");
    await p.getByRole("button", { name: "+ Ajouter une évaluation" }).click();
    const ev = p.locator(".sc-ev").first();
    await ev.getByLabel("Évaluation pendant").selectOption({ label: "Tri" });
    await ev.locator("button.tg").first().click(); // objectif jugé
    await ev.getByRole("button", { name: "+ Ajouter un critère" }).click();
    await expect.poll(() => p.evaluate(() => document.activeElement?.id.startsWith("crit-"))).toBe(true);
    await typeFocused(p, "Classe les faits sans intention");
    await expect.poll(async () => (await saved(p)).entities.criteria[0]?.label, { timeout: 8000 }).toBe("Classe les faits sans intention");
    expect(await side(p).locator(".sc-cov").textContent()).toContain("Critère");
    expect(await mention(p, "Modalités d'évaluation")).toBe("Partiel"); // la sanction éventuelle se précise dans l'export
    // un critère vidé disparaît
    const crit = ev.getByLabel("Critère 1", { exact: true }); await crit.fill(""); await crit.press("Enter");
    await expect.poll(async () => (await saved(p)).entities.criteria.length, { timeout: 8000 }).toBe(0);
    expect(await side(p).textContent()).toContain("Une évaluation n'a aucun critère");
    await ev.getByRole("button", { name: "Supprimer l'évaluation" }).click();
    await expect.poll(async () => (await saved(p)).entities.assessments.length, { timeout: 8000 }).toBe(0);
    expect((await saved(p)).entities.objectives).toHaveLength(1);
  });

  it("séquence : renommer, ajouter, supprimer refusée tant qu'elle contient des activités ; l'étape « Construire le déroulé » du parcours se coche", async () => {
    const p = await fresh(app);
    await createProject(p, "Parcours déroulé", "activites");
    const w = p.locator("aside.parcours");
    await w.locator(".pc-pill").click();
    expect(await w.locator("li", { hasText: "Construire le déroulé" }).getAttribute("data-state")).not.toBe("done");
    await p.getByRole("button", { name: "+ Ajouter une séquence" }).click();
    await typeFocused(p, "Ouverture");
    await p.getByRole("button", { name: "+ Ajouter une activité" }).click();
    await typeFocused(p, "Accueil");
    await expect.poll(() => w.locator("li", { hasText: "Construire le déroulé" }).getAttribute("data-state"), { timeout: 5000 }).toBe("done");
    await p.getByRole("button", { name: "Supprimer la séquence" }).click();
    expect(await p.locator("[role=status]", { hasText: "contient 1 activité(s)" }).count()).toBeGreaterThan(0);
    expect(await p.locator(".sc-seq[data-sequence]").count()).toBe(1);
  });

  it("téléphone : l'espace Activités tient dans l'écran, sans défilement horizontal", async () => {
    const p = await fresh(app, { width: 390, height: 800, touch: true });
    await openExample(p, "activites");
    await collapseParcours(p);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
