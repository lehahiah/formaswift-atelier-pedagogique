import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { createProject, download, fresh, goSpace, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const poll = (p: Page, pred: (d: any) => boolean) => async () => { const id = projectId(p); await expect.poll(async () => pred(await savedData(p, id)), { timeout: 8000, interval: 150 }).toBe(true); };
const objByLabel = (d: any, label: string) => d.entities.objectives.find((o: any) => o.label === label);
const nodeId = (d: any, label: string) => d.entities.nodes.find((n: any) => n.label === label)?.id;
const card = (p: Page, label: string) => p.locator(`.objcard[data-label="${label}"]`);
/** Ouvre la ligne d'un objectif (les détails sont repliés par défaut) et rend la carte. */
const openCard = async (p: Page, label: string) => {
  const c = card(p, label);
  if ((await c.getAttribute("data-open")) !== "true") await c.locator("button.objhead").click();
  return c;
};
const tab = (p: Page, name: "Objectifs" | "Grains") => p.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
const gcard = (p: Page, title: string) => p.locator(".graincard").filter({ has: p.locator(`input[value="${title}"]`) });
const section = (p: Page) => p.locator("#h-objectifs").locator("xpath=ancestor::section");
const addObjectiveViaForm = async (p: Page, label: string, node?: string) => {
  await section(p).getByLabel("Nouvel objectif").fill(label);
  if (node) await section(p).getByLabel(/Compétence liée/).selectOption({ label: node });
  await section(p).getByRole("button", { name: "Ajouter l'objectif" }).click();
};

describe("G2-05 objectifs et grains (F03)", () => {
  it("T01 : trois objectifs liés chacun à sa compétence, grains liés, couverture 3 sur 3", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    const text = await section(p).textContent();
    expect(text).toContain("Couverture prévue : 3 objectif(s) ; avec activité : 3 sur 3 ; avec évaluation : 3 sur 3");
    const first = await openCard(p, "Distinguer faits et interprétations");
    expect(await first.textContent()).toContain("Identifier les faits");
    expect(await first.textContent()).toContain("2 activité(s), 1 évaluation(s), 1 critère(s)");
    expect(await first.locator("ul.advice").count()).toBe(0);
    expect(await p.locator(".objcard").count()).toBe(3);
    await tab(p, "Grains");
    expect(await p.locator(".graincard").count()).toBe(3);
    expect(await p.locator(".graincard input").first().inputValue()).toContain("Grain : ");
    const d = await savedData(p, projectId(p));
    for (const o of d.entities.objectives) expect(o.nodeIds).toHaveLength(1);
    await goSpace(p, "export");
    const exported = JSON.parse(await download(p, () => p.getByRole("button", { name: "Exporter en JSON" }).click()));
    expect(exported.entities.grains.every((g: any) => g.objectiveIds.length === 1)).toBe(true);
  });

  it("création au clavier (Entrée), liée à une compétence ; enregistrée ; survit au rechargement", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await section(p).getByLabel("Nouvel objectif").focus();
    await p.keyboard.type("Rédiger un compte rendu clair");
    await p.keyboard.press("Tab");
    await p.keyboard.press("Enter"); // sélecteur : ne soumet pas ; on valide avec le bouton
    await section(p).getByLabel(/Compétence liée/).selectOption({ label: "Convenir d’une action" });
    await section(p).getByRole("button", { name: "Ajouter l'objectif" }).click();
    await poll(p, (d) => !!objByLabel(d, "Rédiger un compte rendu clair"))();
    const d = await savedData(p, projectId(p));
    expect(objByLabel(d, "Rédiger un compte rendu clair").nodeIds).toEqual([nodeId(d, "Convenir d’une action")]);
    await p.reload(); await p.waitForSelector(".objcard");
    expect(await p.locator(".objcard").count()).toBe(4);
    expect(await section(p).getByLabel("Nouvel objectif").inputValue()).toBe("");
  });

  it("intitulé vide : message, rien n'est créé", async () => {
    const p = await fresh(app);
    await createProject(p, "Vide", "objectifs");
    await section(p).getByRole("button", { name: "Ajouter l'objectif" }).click();
    expect(await section(p).locator("[role=status]").first().textContent()).toContain("Saisissez l'intitulé");
    expect(await p.locator(".objcard").count()).toBe(0);
    expect(await section(p).textContent()).toContain("Aucun objectif pour l'instant");
  });

  it("renommer : identifiant, compétences et couverture conservés", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    const before = await savedData(p, projectId(p));
    const o = objByLabel(before, "Reformuler un désaccord sans jugement");
    await openCard(p, "Reformuler un désaccord sans jugement");
    const input = p.locator(`#obj-label-${o.id}`);
    await input.fill("Reformuler un désaccord avec neutralité");
    await input.press("Enter");
    await poll(p, (d) => d.entities.objectives.find((x: any) => x.id === o.id)?.label === "Reformuler un désaccord avec neutralité")();
    const after = await savedData(p, projectId(p));
    expect(after.entities.objectives.find((x: any) => x.id === o.id).nodeIds).toEqual(o.nodeIds);
    expect(after.entities.activities.find((a: any) => a.objectiveIds.includes(o.id))).toBeTruthy();
    expect(await p.locator(`.objcard[data-objective="${o.id}"]`).textContent()).toContain("2 activité(s)");
  });

  it("lier et délier des compétences : plusieurs possibles, aucune signalée sans bloquer", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    const c = await openCard(p, "Distinguer faits et interprétations");
    await c.getByLabel(/Lier l'objectif « Distinguer/).selectOption({ label: "Convenir d’une action" });
    await poll(p, (d) => objByLabel(d, "Distinguer faits et interprétations").nodeIds.length === 2)();
    await c.getByRole("button", { name: /Délier la compétence « Identifier les faits »/ }).click();
    await c.getByRole("button", { name: /Délier la compétence « Convenir d’une action »/ }).click();
    await poll(p, (d) => objByLabel(d, "Distinguer faits et interprétations").nodeIds.length === 0)();
    expect(await c.textContent()).toContain("l'objectif n'est rattaché à rien sur la carte");
    await goSpace(p, "controles");
    expect(await p.locator("#h-ctrl").locator("xpath=ancestor::section").textContent()).toContain("n'est rattaché à aucune compétence");
  });

  it("suggestions : verbe peu observable, avec la raison, ignorable (et de retour au rechargement)", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await addObjectiveViaForm(p, "Comprendre la communication non violente", "Identifier les faits");
    const c = card(p, "Comprendre la communication non violente");
    expect(await c.locator("ul.advice").textContent()).toContain("verbe d'action observable");
    await c.locator("summary", { hasText: "Pourquoi cette suggestion" }).click();
    expect(await c.locator("ul.advice").textContent()).toContain("commence par « comprendre »");
    await c.getByRole("button", { name: "Ignorer cette suggestion" }).click();
    expect(await c.locator("ul.advice").count()).toBe(0);
    await poll(p, (d) => !!objByLabel(d, "Comprendre la communication non violente"))(); // créé quand même : jamais bloquant
    await p.reload(); await p.waitForSelector(".objcard");
    const again = await openCard(p, "Comprendre la communication non violente");
    expect(await again.locator("ul.advice").count()).toBe(1);
  });

  it("suggestion de découpage : crée deux objectifs liés aux mêmes compétences et conserve l'original", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await addObjectiveViaForm(p, "Identifier les faits et reformuler le désaccord sans jugement", "Reformuler sans jugement");
    const c = card(p, "Identifier les faits et reformuler le désaccord sans jugement");
    await c.getByRole("button", { name: "Créer 2 objectifs séparés" }).click();
    await poll(p, (d) => !!objByLabel(d, "Identifier les faits") && !!objByLabel(d, "Reformuler le désaccord sans jugement"))();
    const d = await savedData(p, projectId(p));
    const src = objByLabel(d, "Identifier les faits et reformuler le désaccord sans jugement");
    expect(src).toBeTruthy();
    expect(objByLabel(d, "Identifier les faits").nodeIds).toEqual(src.nodeIds);
    expect(await section(p).locator("[role=status]").first().textContent()).toContain("L'objectif d'origine est conservé");
  });

  it("suppression d'un objectif utilisé : aperçu, Échap annule, les éléments sont détachés (pas supprimés), Annuler restaure", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    const before = await savedData(p, projectId(p));
    const label = "Reformuler un désaccord sans jugement";
    await (await openCard(p, label)).getByRole("button", { name: "Supprimer l'objectif" }).click();
    await p.waitForSelector("dialog[open]");
    expect(await p.textContent("dialog[open]")).toContain("1 grain(s), 2 activité(s), 1 évaluation(s) et 0 adaptation(s)");
    await p.keyboard.press("Escape");
    expect(await p.locator(".objcard").count()).toBe(3);
    await (await openCard(p, label)).getByRole("button", { name: "Supprimer l'objectif" }).click();
    await p.locator("dialog[open] button", { hasText: "Supprimer l'objectif" }).click();
    expect(await p.locator(".objcard").count()).toBe(2);
    await poll(p, (d) => !objByLabel(d, label))();
    const mid = await savedData(p, projectId(p));
    expect(mid.entities.activities).toHaveLength(5);
    expect(mid.entities.grains).toHaveLength(3);
    expect(mid.entities.assessments).toHaveLength(2);
    expect(mid.relations.assessmentLinks.some((l: any) => l.objectiveId === objByLabel(before, label).id)).toBe(false);
    await section(p).getByRole("button", { name: "Annuler", exact: true }).click();
    await poll(p, (d) => !!objByLabel(d, label) && d.relations.assessmentLinks.length === before.relations.assessmentLinks.length)();
    const after = await savedData(p, projectId(p));
    expect(after.entities.objectives).toEqual(before.entities.objectives);
    expect(after.entities.grains).toEqual(before.entities.grains);
    expect(after.entities.activities).toEqual(before.entities.activities);
    expect(after.relations.assessmentLinks).toEqual(before.relations.assessmentLinks);
  });

  it("grains : création, deuxième objectif, durée indicative (entier, facultative, jamais comptée), suppression d'un grain utilisé", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await tab(p, "Grains");
    await section(p).getByLabel("Nouveau grain").fill("Trier faits et opinions");
    await section(p).getByLabel(/Objectif servi/).selectOption({ label: "Distinguer faits et interprétations" });
    await section(p).getByRole("button", { name: "Ajouter le grain" }).click();
    await poll(p, (d) => d.entities.grains.some((g: any) => g.title === "Trier faits et opinions"))();
    const g = gcard(p, "Trier faits et opinions");
    await g.getByLabel(/Lier le grain « Trier faits et opinions » à un objectif/).selectOption({ label: "Proposer une action de suivi vérifiable" });
    await poll(p, (d) => d.entities.grains.find((x: any) => x.title === "Trier faits et opinions").objectiveIds.length === 2)();
    let dur = g.getByLabel(/Durée indicative/);
    await dur.fill("600"); await dur.press("Enter");
    await poll(p, (d) => d.entities.grains.find((x: any) => x.title === "Trier faits et opinions").indicativeDurationMin === 600)();
    await goSpace(p, "vue");
    expect(await p.locator("#h-synth").locator("xpath=ancestor::section").textContent()).toContain("2 h 00"); // jamais additionnée
    await goSpace(p, "objectifs"); await tab(p, "Grains");
    dur = gcard(p, "Trier faits et opinions").getByLabel(/Durée indicative/);
    await dur.fill("abc"); await dur.press("Enter");
    expect(await section(p).locator("[role=status]").first().textContent()).toContain("nombre entier");
    const d1 = await savedData(p, projectId(p));
    expect(d1.entities.grains.find((x: any) => x.title === "Trier faits et opinions").indicativeDurationMin).toBe(600);
    // grain utilisé par une séquence (exemple) : confirmation, séquences conservées
    const used = p.locator(".graincard").first();
    await used.getByRole("button", { name: "Supprimer le grain" }).click();
    await p.waitForSelector("dialog[open]");
    expect(await p.textContent("dialog[open]")).toContain("1 séquence(s)");
    await p.locator("dialog[open] button", { hasText: "Supprimer le grain" }).click();
    await poll(p, (d) => d.entities.grains.length === 3)();
    const d2 = await savedData(p, projectId(p));
    expect(d2.entities.sequences).toHaveLength(2);
    expect(d2.entities.sequences.every((s: any) => s.grainIds.every((id: string) => d2.entities.grains.some((x: any) => x.id === id)))).toBe(true);
  });

  it("depuis la carte : « + Objectif » sur le nœud, la touche O et le bouton de la barre créent un objectif lié et amènent la saisie", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    await p.locator(".mapwrap g[data-node]").filter({ hasText: "Identifier" }).first().click();
    await p.getByRole("button", { name: /Ajouter un objectif lié à « Identifier les faits »/ }).click();
    // la page Objectifs s'ouvre, la ligne est dépliée et la saisie de l'intitulé a le focus
    await expect.poll(() => p.evaluate(() => document.activeElement?.id.startsWith("obj-label-")), { timeout: 5000 }).toBe(true);
    expect(new URL(p.url()).hash).toBe("#objectifs");
    expect(await p.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe("Nouvel objectif");
    await p.keyboard.type("Classer les informations recueillies");
    await p.keyboard.press("Enter");
    await poll(p, (d) => !!objByLabel(d, "Classer les informations recueillies"))();
    const d = await savedData(p, projectId(p));
    expect(objByLabel(d, "Classer les informations recueillies").nodeIds).toEqual([nodeId(d, "Identifier les faits")]);
    // touche O dans l'arbre
    await goSpace(p, "carte");
    await p.locator("li[role=treeitem]").filter({ hasText: "Convenir" }).first().click();
    await p.locator("li[role=treeitem][tabindex='0']").focus();
    await p.keyboard.press("o");
    await expect.poll(() => p.evaluate(() => document.activeElement?.id.startsWith("obj-label-")), { timeout: 5000 }).toBe(true);
    // bouton de la barre
    await goSpace(p, "carte");
    await p.locator("li[role=treeitem]").filter({ hasText: "Reformuler" }).first().click();
    await p.getByRole("button", { name: "Ajouter un objectif à ce nœud" }).click();
    await poll(p, (d2) => d2.entities.objectives.length === 6)();
  });

  it("l'historique est commun à la carte et aux objectifs : Annuler retire l'objectif créé depuis la carte", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    await p.locator(".mapwrap g[data-node]").filter({ hasText: "Convenir" }).first().click();
    await p.getByRole("button", { name: /Ajouter un objectif lié à/ }).click();
    await expect.poll(() => p.locator(".objcard").count(), { timeout: 5000 }).toBe(4);
    await section(p).getByRole("button", { name: "Annuler", exact: true }).click();
    expect(await p.locator(".objcard").count()).toBe(3);
  });

  it("objectif sans compétence ni grain sans objectif : alertes dans les contrôles, jamais bloquantes", async () => {
    const p = await fresh(app);
    await createProject(p, "Alertes", "objectifs");
    await addObjectiveViaForm(p, "Rédiger une synthèse structurée");
    await tab(p, "Grains");
    await section(p).getByLabel("Nouveau grain").fill("Grain isolé");
    await section(p).getByRole("button", { name: "Ajouter le grain" }).click();
    await poll(p, (d) => d.entities.grains.length === 1 && d.entities.objectives.length === 1)();
    await goSpace(p, "controles");
    const ctrl = await p.locator("#h-ctrl").locator("xpath=ancestor::section").textContent();
    expect(ctrl).toContain("n'est rattaché à aucune compétence");
    expect(ctrl).toContain("n'est lié à aucun objectif");
  });
});
