import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { ROOT } from "../scripts/browser.ts";
import { buildEnvelope } from "../src/domain/index.ts";
import { buildView, flatten } from "../src/domain/mindmap/model.ts";
import { bigMap } from "../spikes/mindmap/src/gen.ts";
import { goSpace, createProject, download, fresh, openExample, projectId, savedData, startApp, upload, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

/** Intitulés visibles de l'arbre (sans le texte de couverture). */
const labels = (p: Page) => p.$$eval("li[role=treeitem] > .label", (ls) => ls.map((l) => (l.childNodes[0]?.textContent ?? "").replace(/ \(replié\)$/, "")));
const sel = (p: Page) => p.evaluate(() => document.activeElement?.querySelector(":scope > .label")?.childNodes[0]?.textContent ?? "");
const parentsOf = (d: any) => Object.fromEntries(d.relations.nodeRelations.filter((r: any) => r.type === "decompose").map((r: any) => [d.entities.nodes.find((n: any) => n.id === r.targetId).label, d.entities.nodes.find((n: any) => n.id === r.sourceId).label]));
const childrenOf = (d: any, label: string): string[] => { const id = d.entities.nodes.find((n: any) => n.label === label)?.id; return d.relations.nodeRelations.filter((r: any) => r.type === "decompose" && r.sourceId === id).map((r: any) => d.entities.nodes.find((n: any) => n.id === r.targetId).label); };
const waitSaved = (p: Page, pred: (d: any) => boolean) => async () => { const id = projectId(p); await expect.poll(async () => pred(await savedData(p, id)), { timeout: 8000, interval: 150 }).toBe(true); };
const notice = (p: Page) => p.locator(".mapnotice").first().textContent();
const moveTo = async (p: Page, label: string) => {
  const value = await p.$$eval(".move option", (os, l) => (os.find((o) => (o.textContent ?? "").trim() === l) as HTMLOptionElement | undefined)?.value ?? "", label);
  await p.locator(".move select").selectOption(value);
};
async function typeLabel(p: Page, text: string) { await p.keyboard.press("Control+a"); await p.keyboard.type(text); await p.keyboard.press("Enter"); }
async function focusTree(p: Page) { await p.locator("li[role=treeitem][tabindex='0']").focus(); }

describe("G2-04 carte des compétences : création et clavier (F02)", () => {
  it("carte vide : message d'aide, première compétence, vues synchronisées, persistance", async () => {
    const p = await fresh(app);
    await createProject(p, "Animer une réunion", "carte");
    expect(await p.textContent("#h-carte ~ .map")).toContain("La carte est vide");
    expect(await p.textContent("details.outline pre")).toContain("(carte vide)");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click();
    expect(await p.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Intitulé de la compétence");
    await typeLabel(p, "Conduire une réunion efficace");
    expect(await labels(p)).toEqual(["Conduire une réunion efficace"]);
    expect(await p.textContent(".svgbox")).toContain("Conduire une réunion efficace");
    expect(await p.textContent("details.outline pre")).toContain("Conduire une réunion efficace");
    expect(await p.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("treeitem");
    await waitSaved(p, (d) => d.entities.nodes.length === 1)();
    await p.reload(); await p.waitForSelector("ul[role=tree]");
    expect(await labels(p)).toEqual(["Conduire une réunion efficace"]);
    await goSpace(p, "vue");
    expect(await p.textContent("dl.sum")).toContain("Compétences et composantes1");
  });

  it("construction et réorganisation au clavier seul (ajout, frère, déplacement, renommage), identifiants conservés", async () => {
    const p = await fresh(app);
    await createProject(p, "Carte clavier", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click();
    await typeLabel(p, "Racine");
    await p.keyboard.press("a"); await typeLabel(p, "Préparer");
    await p.keyboard.press("Shift+A"); await typeLabel(p, "Conduire");
    await p.keyboard.press("a"); await typeLabel(p, "Ouvrir");
    expect(await labels(p)).toEqual(["Racine", "Préparer", "Conduire", "Ouvrir"]);
    await p.keyboard.press("ArrowLeft"); // Ouvrir est une feuille : remonte au parent, Conduire
    expect(await sel(p)).toBe("Conduire");
    await p.keyboard.press("Alt+ArrowUp");
    expect(await labels(p)).toEqual(["Racine", "Conduire", "Ouvrir", "Préparer"]);
    await p.keyboard.press("Alt+ArrowDown");
    await p.keyboard.press("Alt+ArrowRight"); // devient enfant du frère précédent (Préparer)
    expect(await notice(p)).toContain("devient enfant de Préparer");
    await waitSaved(p, (d) => parentsOf(d)["Conduire"] === "Préparer")();
    const idsBefore = (await savedData(p, projectId(p))).entities.nodes.map((n: any) => [n.label, n.id]);
    await p.keyboard.press("Alt+ArrowLeft"); // remonte d'un niveau
    await waitSaved(p, (d) => parentsOf(d)["Conduire"] === "Racine")();
    const after = await savedData(p, projectId(p));
    expect(after.entities.nodes.map((n: any) => [n.label, n.id])).toEqual(idsBefore); // identifiants conservés
    expect(childrenOf(after, "Racine")).toEqual(["Préparer", "Conduire"]);
    expect(childrenOf(after, "Conduire")).toEqual(["Ouvrir"]);
    await p.keyboard.press("F2"); await typeLabel(p, "Animer");
    expect(await notice(p)).toContain("Renommé : Animer");
    await p.keyboard.press("Alt+ArrowLeft"); // Conduire est sous Racine : devient racine ? non, promote au-dessus de Racine
    expect((await p.locator("li[role=treeitem]").count())).toBe(4);
  });

  it("repli et dépli, aria-level et position, un seul arrêt de tabulation, focus visible", async () => {
    const p = await fresh(app);
    await openExample(p);
    const items = await p.$$eval("li[role=treeitem]", (l) => l.map((x) => [x.getAttribute("aria-level"), x.getAttribute("aria-posinset"), x.getAttribute("aria-setsize")]));
    expect(items).toEqual([["1", "1", "1"], ["2", "1", "3"], ["2", "2", "3"], ["2", "3", "3"]]);
    expect(await p.$$eval("li[role=treeitem][tabindex='0']", (l) => l.length)).toBe(1);
    await focusTree(p);
    expect(parseFloat(await p.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth))).toBeGreaterThanOrEqual(2);
    await p.keyboard.press("ArrowLeft");
    expect(await p.getAttribute("li[role=treeitem]", "aria-expanded")).toBe("false");
    expect(await labels(p)).toHaveLength(1);
    expect(await p.$$eval(".svgbox [data-node]", (n) => n.length)).toBe(1);
    await p.keyboard.press("ArrowRight");
    expect(await labels(p)).toHaveLength(4);
    await p.keyboard.press("End");
    expect(await sel(p)).toBe("Convenir d’une action");
  });

  it("sans clavier : la barre d'actions et la liste « Déplacer sous » font tout (aucun glisser-déposer)", async () => {
    const p = await fresh(app);
    await createProject(p, "Carte souris", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click();
    await typeLabel(p, "Racine");
    await p.getByRole("button", { name: "Ajouter une branche", exact: true }).click(); await typeLabel(p, "Alpha");
    await p.getByRole("button", { name: "Ajouter au même niveau", exact: true }).click(); await typeLabel(p, "Beta");
    await p.getByRole("button", { name: "Monter", exact: true }).click();
    expect(await labels(p)).toEqual(["Racine", "Beta", "Alpha"]);
    await p.getByRole("button", { name: "Rendre enfant du frère précédent" }).click(); // Beta est premier : refusé
    expect(await notice(p)).toContain("Aucun frère précédent");
    await moveTo(p, "Alpha");
    expect(await labels(p)).toEqual(["Racine", "Alpha", "Beta"]);
    await p.getByRole("button", { name: "Renommer" }).click(); await typeLabel(p, "Beta bis");
    await p.locator("li[role=treeitem] > .label", { hasText: "Racine" }).click(); // sélection à la souris
    await p.getByRole("button", { name: "Replier" }).click();
    expect(await labels(p)).toEqual(["Racine"]);
    await waitSaved(p, (d) => parentsOf(d)["Beta bis"] === "Alpha")();
  });

  it("déplacement vers une descendante refusé (cycle), structure inchangée", async () => {
    const p = await fresh(app);
    await createProject(p, "Cycle", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click(); await typeLabel(p, "A");
    await p.keyboard.press("a"); await typeLabel(p, "B");
    await p.keyboard.press("a"); await typeLabel(p, "C");
    await waitSaved(p, (d) => d.entities.nodes.length === 3)();
    await p.keyboard.press("Home"); await p.keyboard.press("ArrowDown"); // B
    expect(await sel(p)).toBe("B");
    const before = await savedData(p, projectId(p));
    await moveTo(p, "C");
    expect(await notice(p)).toContain("cycle");
    expect(parentsOf(before)).toEqual({ B: "A", C: "B" });
    expect(await labels(p)).toEqual(["A", "B", "C"]);
  });
});

describe("G2-04 suppression liée, annulation et restauration (T14), renommage propagé (T13)", () => {
  it("T14 : aperçu des dépendances, Échap annule, l'objectif est détaché (jamais supprimé), Ctrl+Z restaure, Ctrl+Y rétablit", async () => {
    const p = await fresh(app);
    await openExample(p);
    const id = projectId(p);
    const before = await savedData(p, id);
    await focusTree(p);
    await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); // « Reformuler sans jugement » (un objectif lié)
    expect(await sel(p)).toBe("Reformuler sans jugement");
    await p.keyboard.press("Delete");
    await p.waitForSelector("dialog[open]");
    expect(await p.textContent("dialog")).toContain("1 objectif(s) lié(s)");
    await p.keyboard.press("Escape");
    expect(await labels(p)).toHaveLength(4);
    await p.keyboard.press("Delete");
    await p.locator("dialog button", { hasText: "Supprimer la branche" }).click();
    expect(await labels(p)).toEqual(["Gérer un désaccord professionnel", "Identifier les faits", "Convenir d’une action"]);
    const objId = before.entities.objectives.find((o: any) => o.label === "Reformuler un désaccord sans jugement").id;
    await waitSaved(p, (d) => d.entities.nodes.length === 3 && d.entities.objectives.find((o: any) => o.id === objId).nodeIds.length === 0)();
    expect(await p.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("treeitem");
    await p.keyboard.press("Control+z");
    expect(await labels(p)).toHaveLength(4);
    const nodeId = before.entities.nodes.find((n: any) => n.label === "Reformuler sans jugement").id;
    await waitSaved(p, (d) => d.entities.nodes.length === 4 && d.entities.objectives.find((o: any) => o.id === objId).nodeIds[0] === nodeId)();
    await p.keyboard.press("Control+y");
    expect(await labels(p)).toHaveLength(3);
    await p.getByRole("button", { name: "Annuler", exact: true }).first().click();
    expect(await labels(p)).toHaveLength(4);
    const restored = await savedData(p, id);
    expect(restored.relations.nodeRelations).toHaveLength(3);
    await goSpace(p, "vue"); // la suppression n'a jamais supprimé d'objectif
    expect(await p.textContent("dl.sum")).toContain("Objectifs3");
  });

  it("suppression d'un parent en gardant ses sous-éléments : ils prennent sa place, dans l'ordre", async () => {
    const p = await fresh(app);
    await createProject(p, "Garder", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click(); await typeLabel(p, "R");
    await p.keyboard.press("a"); await typeLabel(p, "Avant");
    await p.keyboard.press("Shift+A"); await typeLabel(p, "Parent");
    await p.keyboard.press("a"); await typeLabel(p, "Fils 1");
    await p.keyboard.press("Shift+A"); await typeLabel(p, "Fils 2");
    await p.keyboard.press("ArrowLeft"); await p.keyboard.press("Delete");
    await p.waitForSelector("dialog[open]");
    expect(await p.textContent("dialog")).toContain("2 sous-élément(s)");
    await p.locator("dialog button", { hasText: "garder ses sous-éléments" }).click();
    expect(await labels(p)).toEqual(["R", "Avant", "Fils 1", "Fils 2"]);
    await waitSaved(p, (d) => childrenOf(d, "R").join() === "Avant,Fils 1,Fils 2")();
  });

  it("suppression d'une feuille sans dépendance : immédiate et annulable", async () => {
    const p = await fresh(app);
    await createProject(p, "Feuille", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click(); await typeLabel(p, "R");
    await p.keyboard.press("a"); await typeLabel(p, "Feuille");
    await p.keyboard.press("Delete");
    expect(await p.locator("dialog[open]").count()).toBe(0);
    expect(await labels(p)).toEqual(["R"]);
    expect(await notice(p)).toContain("Vous pouvez annuler");
    await p.keyboard.press("Control+z");
    expect(await labels(p)).toEqual(["R", "Feuille"]);
  });

  it("T13 : un renommage apparaît dans l'arbre, la carte graphique, la version textuelle, l'enregistrement et l'export, sans changer les identifiants", async () => {
    const p = await fresh(app);
    await openExample(p);
    const id = projectId(p);
    const before = await savedData(p, id);
    await focusTree(p);
    await p.keyboard.press("ArrowDown"); await p.keyboard.press("F2");
    await typeLabel(p, "Distinguer les faits des opinions");
    expect(await labels(p)).toContain("Distinguer les faits des opinions");
    expect(await p.textContent(".svgbox")).toContain("Distinguer les faits des opinions");
    expect(await p.textContent("details.outline pre")).toContain("Distinguer les faits des opinions");
    expect(await p.locator(".mapnotice").first().textContent()).toContain("Renommé");
    const c2 = before.entities.nodes.find((n: any) => n.label === "Identifier les faits").id;
    await waitSaved(p, (d) => d.entities.nodes.find((n: any) => n.id === c2)?.label === "Distinguer les faits des opinions")();
    const after = await savedData(p, id);
    expect(after.entities.nodes.map((n: any) => n.id)).toEqual(before.entities.nodes.map((n: any) => n.id));
    expect(after.entities.objectives.map((o: any) => [o.id, o.nodeIds])).toEqual(before.entities.objectives.map((o: any) => [o.id, o.nodeIds]));
    await goSpace(p, "export");
    const exported = await download(p, () => p.getByRole("button", { name: "Télécharger une sauvegarde" }).click());
    expect(JSON.parse(exported).entities.nodes.find((n: any) => n.id === c2).label).toBe("Distinguer les faits des opinions");
    await goSpace(p, "carte");
    await p.reload(); await p.waitForSelector("ul[role=tree]");
    expect(await labels(p)).toContain("Distinguer les faits des opinions");
  });

  it("l'historique ne défait jamais une modification de la fiche saisie entre-temps", async () => {
    const p = await fresh(app);
    await createProject(p, "Titre A", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click(); await typeLabel(p, "Racine");
    await goSpace(p, "fiche");
    await p.getByLabel("Titre", { exact: true }).fill("Titre B");
    await p.waitForFunction(() => document.querySelector("h1")?.textContent === "Titre B");
    await goSpace(p, "carte");
    await p.locator("li[role=treeitem][tabindex='0']").focus();
    await p.keyboard.press("Control+z"); // ajout et saisie de l'intitulé ne forment qu'une seule étape d'annulation
    expect(await labels(p)).toEqual([]);
    expect(await p.textContent("h1")).toBe("Titre B");
  });
});

describe("G2-04 grande carte (T06) et exports graphiques", () => {
  it("T06 : 150 nœuds, navigation au clavier, repli, exports SVG de la carte et d'une branche ; mesures", async () => {
    const data = bigMap(150);
    const text = JSON.stringify(await buildEnvelope(data));
    const p = await fresh(app);
    await upload(p, text);
    await p.waitForSelector(".proj");
    await p.getByRole("button", { name: "Ouvrir", exact: true }).click();
    await p.waitForURL(/\/projet\/\?id=/); await p.waitForSelector("#h-synth"); // la page projet est chargée avant de changer d'espace
    await goSpace(p, "carte");
    await p.waitForSelector("ul[role=tree]");
    expect(await p.$$eval("li[role=treeitem]", (l) => l.length)).toBe(150);
    expect(await p.$$eval(".svgbox [data-node]", (n) => n.length)).toBe(150);
    expect(await p.textContent(".map")).toContain("150 éléments");
    await focusTree(p);
    const t0 = Date.now();
    for (let i = 0; i < 40; i++) await p.keyboard.press("ArrowDown");
    const keyMs = Date.now() - t0;
    await p.keyboard.press("End");
    const last = flatten(buildView(data).roots).at(-1)!.label;
    expect(await sel(p)).toBe(last);
    await p.keyboard.press("Home");
    const t1 = Date.now();
    await p.keyboard.press("ArrowLeft");
    const collapseMs = Date.now() - t1;
    expect(await labels(p)).toHaveLength(1);
    await p.keyboard.press("ArrowRight");
    expect(await p.$$eval("li[role=treeitem]", (l) => l.length)).toBe(150);
    const whole = await download(p, () => p.getByRole("button", { name: "Télécharger l'image de la carte" }).click());
    expect(whole.startsWith("<svg")).toBe(true);
    expect((whole.match(/data-node=/g) ?? []).length).toBe(150);
    await focusTree(p); // le focus était sur le bouton d'export
    await p.keyboard.press("ArrowDown"); // Composante 1 : ses descendants + elle-même
    const branch = await download(p, () => p.getByRole("button", { name: "Télécharger l'image de la branche choisie" }).click());
    const n = (branch.match(/data-node=/g) ?? []).length;
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThan(150);
    expect(branch).toContain("Branche : Composante 1");
    mkdirSync(join(ROOT, "reports"), { recursive: true });
    writeFileSync(join(ROOT, "reports/g2-04-mesures.json"), JSON.stringify({ noeuds: 150, quarantePressionsFlecheMs: keyMs, replierRacineMs: collapseMs, noeudsDansLaBranche: n }, null, 2) + "\n");
    expect(keyMs).toBeLessThan(15000);
  }, 120000);

  it("SVG exporté : texte réel, titre, légende ; libellés échappés ; version textuelle équivalente de même effectif", async () => {
    const p = await fresh(app);
    await openExample(p);
    await focusTree(p); await p.keyboard.press("ArrowDown"); await p.keyboard.press("F2");
    await typeLabel(p, `A & B <i>"x"</i>`);
    const svg = await download(p, () => p.getByRole("button", { name: "Télécharger l'image de la carte" }).click());
    expect(svg).toContain("A &amp; B &lt;i&gt;&quot;x&quot;&lt;/i&gt;");
    expect(svg).not.toContain("<i>");
    expect(svg).toContain("Légende");
    const lines = (await p.textContent("details.outline pre"))!.split("\n");
    expect(lines).toHaveLength(4);
    expect(await p.$$eval(".svgbox [data-node]", (n) => n.length)).toBe(4);
  });
});

const nodeG = (p: Page, label: string) => p.locator(".mapwrap g[data-node]").filter({ hasText: label }).first();
const plusNames = (p: Page) => p.$$eval(".mapwrap .plus:not(.obj)", (b) => b.map((x) => x.getAttribute("aria-label")));
const mapRename = async (p: Page, text: string) => {
  await p.waitForSelector("input.maprename");
  expect(await p.evaluate(() => document.activeElement?.className)).toBe("maprename");
  await p.keyboard.type(text);
  await p.keyboard.press("Enter");
  await p.waitForSelector("input.maprename", { state: "detached" });
};

describe("G2-04b petits « + » sur la carte : enfant, frère, parent (comme un logiciel de carte mentale)", () => {
  it("le nœud sélectionné montre trois « + » nommés ; le nœud survolé les montre aussi", async () => {
    const p = await fresh(app);
    await openExample(p);
    await nodeG(p, "Reformuler").click();
    expect(await plusNames(p)).toEqual([
      "Ajouter un parent au-dessus de « Reformuler sans jugement »",
      "Ajouter une branche enfant à « Reformuler sans jugement »",
      "Ajouter une branche au même niveau, après « Reformuler sans jugement »",
    ]);
    await nodeG(p, "Convenir").hover();
    expect((await plusNames(p))[1]).toContain("Convenir d’une action");
  });

  it("« + » à droite : une branche enfant, saisie de l'intitulé directement sur la carte", async () => {
    const p = await fresh(app);
    await openExample(p);
    await nodeG(p, "Reformuler").click();
    await p.getByRole("button", { name: /Ajouter une branche enfant à « Reformuler/ }).click();
    await mapRename(p, "Écouter sans interrompre");
    expect(await labels(p)).toContain("Écouter sans interrompre");
    expect(await p.textContent(".svgbox")).toContain("Écouter sans interrompre");
    await waitSaved(p, (d) => parentsOf(d)["Écouter sans interrompre"] === "Reformuler sans jugement")();
  });

  it("« + » dessous : un frère juste APRÈS le nœud, pas à la fin", async () => {
    const p = await fresh(app);
    await openExample(p);
    await nodeG(p, "Identifier").click();
    await p.getByRole("button", { name: /Ajouter une branche au même niveau, après « Identifier/ }).click();
    await mapRename(p, "Frère inséré");
    await waitSaved(p, (d) => childrenOf(d, "Gérer un désaccord professionnel").join("|") === "Identifier les faits|Frère inséré|Reformuler sans jugement|Convenir d’une action")();
  });

  it("« + » à gauche : un parent au-dessus, qui prend la place du nœud ; identifiants et objectifs conservés", async () => {
    const p = await fresh(app);
    await openExample(p);
    const before = await savedData(p, projectId(p));
    await nodeG(p, "Convenir").click();
    await p.getByRole("button", { name: /Ajouter un parent au-dessus de « Convenir/ }).click();
    await mapRename(p, "Étape intermédiaire");
    await waitSaved(p, (d) => parentsOf(d)["Convenir d’une action"] === "Étape intermédiaire")();
    const after = await savedData(p, projectId(p));
    expect(childrenOf(after, "Gérer un désaccord professionnel")).toEqual(["Identifier les faits", "Reformuler sans jugement", "Étape intermédiaire"]);
    expect(after.entities.objectives).toEqual(before.entities.objectives);
    for (const n of before.entities.nodes) expect(after.entities.nodes.find((x: any) => x.id === n.id)).toEqual(n);
    expect(await labels(p)).toEqual(["Gérer un désaccord professionnel", "Identifier les faits", "Reformuler sans jugement", "Étape intermédiaire", "Convenir d’une action"]);
  });

  it("parent d'une racine : une nouvelle racine au-dessus ; ajouter puis nommer = une seule annulation", async () => {
    const p = await fresh(app);
    await openExample(p);
    await nodeG(p, "Gérer un désaccord").click();
    await p.getByRole("button", { name: /Ajouter un parent au-dessus de « Gérer/ }).click();
    await mapRename(p, "Compétence générale");
    expect((await labels(p))[0]).toBe("Compétence générale");
    await p.keyboard.press("Control+z");
    expect(await labels(p)).toEqual(["Gérer un désaccord professionnel", "Identifier les faits", "Reformuler sans jugement", "Convenir d’une action"]);
  });

  it("Échap pendant la saisie garde « Nouvelle branche » ; double-clic renomme sur la carte", async () => {
    const p = await fresh(app);
    await openExample(p);
    await nodeG(p, "Identifier").click();
    await p.getByRole("button", { name: /Ajouter une branche enfant à « Identifier/ }).click();
    await p.waitForSelector("input.maprename");
    await p.keyboard.press("Escape");
    expect(await labels(p)).toContain("Nouvelle branche");
    await nodeG(p, "Nouvelle branche").dblclick();
    await mapRename(p, "Nommée à la souris");
    expect(await labels(p)).toContain("Nommée à la souris");
    expect(await labels(p)).not.toContain("Nouvelle branche");
  });

  it("au clavier : P ajoute un parent, Maj+A un frère après, et le bouton « Ajouter un parent » de la barre", async () => {
    const p = await fresh(app);
    await createProject(p, "Clavier plus", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click(); await typeLabel(p, "A");
    await p.keyboard.press("a"); await typeLabel(p, "B");
    await p.keyboard.press("Shift+A"); await typeLabel(p, "C");
    await p.keyboard.press("ArrowUp"); // B
    await p.keyboard.press("Shift+A"); await typeLabel(p, "B2"); // juste après B, avant C
    await waitSaved(p, (d) => childrenOf(d, "A").join() === "B,B2,C")();
    await p.keyboard.press("p"); await typeLabel(p, "P1"); // parent de B2
    await waitSaved(p, (d) => parentsOf(d)["B2"] === "P1" && parentsOf(d)["P1"] === "A")();
    await p.getByRole("button", { name: "Ajouter un parent", exact: true }).click(); await typeLabel(p, "P2");
    await waitSaved(p, (d) => parentsOf(d)["P1"] === "P2" && childrenOf(d, "A").join() === "B,P2,C")();
  });

  it("au toucher en paysage : toucher un nœud puis le « + » enfant", async () => {
    const p = await fresh(app, { width: 844, height: 390, touch: true });
    await openExample(p);
    await nodeG(p, "Identifier").tap();
    await p.getByRole("button", { name: /Ajouter une branche enfant à « Identifier/ }).tap();
    await mapRename(p, "Ajouté au doigt");
    await waitSaved(p, (d) => parentsOf(d)["Ajouté au doigt"] === "Identifier les faits")();
  });

  it("conseil de rotation : visible sur téléphone en portrait, absent en paysage, masquable et mémorisé", async () => {
    const p = await fresh(app, { width: 390, height: 844, touch: true });
    await openExample(p);
    expect(await p.getByRole("note").textContent()).toContain("tournez votre téléphone en mode paysage");
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForFunction(() => document.querySelectorAll("[role=note]").length === 0);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForSelector("[role=note]");
    await p.getByRole("button", { name: "Masquer ce conseil" }).click();
    expect(await p.locator("[role=note]").count()).toBe(0);
    await p.reload(); await p.waitForSelector("ul[role=tree]");
    expect(await p.locator("[role=note]").count()).toBe(0);
    const desktop = await fresh(app, { width: 1280, height: 900 });
    await openExample(desktop);
    expect(await desktop.locator("[role=note]").count()).toBe(0);
  });
});
