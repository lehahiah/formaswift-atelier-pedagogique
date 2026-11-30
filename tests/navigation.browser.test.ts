import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { createProject, fresh, goSpace, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const menu = (p: Page) => p.locator("nav.pnav");
const hash = (p: Page) => new URL(p.url()).hash;
const noHScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

describe("G2-15 navigation par espaces (menu à gauche, une page à la fois)", () => {
  it("un nouveau projet s'ouvre sur la vue d'ensemble ; le menu a six espaces et marque la page courante", async () => {
    const p = await fresh(app);
    await createProject(p, "Navigation", "vue");
    expect((await menu(p).locator("a").allTextContents()).map((t) => t.replace(/\d+$/, "").trim())).toEqual(["Vue d'ensemble", "Fiche", "Carte", "Objectifs", "Contrôles", "Export"]);
    expect(await menu(p).locator("a[aria-current=page]").textContent()).toContain("Vue d'ensemble");
    expect(await p.locator("section.card").count()).toBeGreaterThan(0);
    // un seul espace affiché à la fois
    expect(await p.locator("#h-fiche, #h-carte, #h-objectifs, #h-save").count()).toBe(0);
  });

  it("le menu change de page ; le fragment d'URL, le retour arrière et le lien direct fonctionnent", async () => {
    const p = await fresh(app);
    await openExample(p, "vue");
    await menu(p).getByRole("link", { name: /^Carte/ }).click();
    await p.waitForSelector("#h-carte");
    expect(hash(p)).toBe("#carte");
    expect(await p.locator("#h-synth").count()).toBe(0);
    await menu(p).getByRole("link", { name: /^Objectifs/ }).click();
    await p.waitForSelector("#h-objectifs");
    await p.goBack();
    await p.waitForSelector("#h-carte");
    expect(await menu(p).locator("a[aria-current=page]").textContent()).toContain("Carte");
    // lien direct vers un espace, y compris après rechargement
    await p.evaluate(() => { window.location.hash = "export"; });
    await p.waitForSelector("#h-save");
    await p.reload(); await p.waitForSelector("#h-save");
    // fragment inconnu : retour sur la vue d'ensemble, sans erreur
    await p.evaluate(() => { window.location.hash = "nimporte-quoi"; });
    await p.waitForSelector("#h-synth");
  });

  it("l'arrivée dans un espace place le focus sur son titre (clavier et lecteur d'écran)", async () => {
    const p = await fresh(app);
    await openExample(p, "vue");
    await menu(p).getByRole("link", { name: /^Fiche/ }).click();
    await p.waitForSelector("#h-fiche");
    await expect.poll(() => p.evaluate(() => document.activeElement?.id), { timeout: 3000 }).toBe("h-fiche");
  });

  it("vue d'ensemble : couverture de l'exemple, et « À regarder » mène à l'espace concerné", async () => {
    const p = await fresh(app);
    await openExample(p, "vue");
    const t = await p.locator("#h-synth").locator("xpath=ancestor::section").textContent();
    expect(t).toContain("3 sur 3");
    expect(await p.locator(".meter").count()).toBe(3);
    // un objectif sans compétence crée une alerte ; « Voir » ouvre les objectifs
    await goSpace(p, "objectifs");
    await p.getByLabel("Nouvel objectif").fill("Rédiger une synthèse structurée");
    await p.getByRole("button", { name: "Ajouter l'objectif" }).click();
    await goSpace(p, "vue");
    expect(await p.locator("#h-watch").locator("xpath=ancestor::section").textContent()).toContain("n'est rattaché à aucune compétence");
    await p.locator("ul.watch button", { hasText: "Voir" }).first().click();
    await p.waitForSelector("#h-objectifs");
  });

  it("les objectifs sont repliés par défaut, se déplient, et les grains ont leur onglet", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    expect(await p.locator(".objcard").count()).toBe(3);
    expect(await p.locator(".objdetail").count()).toBe(0);
    expect(await p.locator(".objcard button.objhead").first().getAttribute("aria-expanded")).toBe("false");
    await p.locator(".objcard button.objhead").first().click();
    expect(await p.locator(".objdetail").count()).toBe(1);
    expect(await p.locator(".objcard button.objhead").first().getAttribute("aria-expanded")).toBe("true");
    await p.getByRole("tab", { name: /^Grains/ }).click();
    expect(await p.locator(".objcard").count()).toBe(0);
    expect(await p.locator(".graincard").count()).toBe(3);
  });

  it("mode guidé : parcours en étapes, facultatif, mémorisé", async () => {
    const p = await fresh(app);
    await createProject(p, "Guidé", "vue");
    expect(await p.locator("ol.steps").count()).toBe(0);
    await p.getByRole("button", { name: "Mode guidé" }).click();
    expect(await p.locator("ol.steps li").count()).toBe(5);
    expect(await p.locator("ol.steps li[data-state=now] b").textContent()).toBe("Besoin");
    await p.locator("ol.steps button", { hasText: "Compétences" }).click();
    await p.waitForSelector("#h-carte");
    await p.reload(); await goSpace(p, "vue");
    expect(await p.locator("ol.steps").count()).toBe(1); // mémorisé
    await p.getByRole("button", { name: "Mode guidé" }).click();
    expect(await p.locator("ol.steps").count()).toBe(0);
  });

  it("téléphone : le menu devient une barre d'onglets en bas, sans défilement horizontal, sur chaque espace", async () => {
    const p = await fresh(app, { width: 390, height: 800, touch: true });
    await openExample(p, "vue");
    const box = await menu(p).boundingBox();
    expect(box!.y + box!.height).toBeGreaterThan(790);
    expect(box!.width).toBeGreaterThan(380);
    for (const s of ["vue", "fiche", "carte", "objectifs", "controles", "export"] as const) {
      await menu(p).locator(`a[href="#${s}"]`).tap();
      await p.waitForFunction((h) => window.location.hash === `#${h}`, s);
      expect(await noHScroll(p), `défilement horizontal dans ${s}`).toBe(true);
    }
  });

  it("l'enregistrement et l'historique survivent aux changements d'espace", async () => {
    const p = await fresh(app);
    await createProject(p, "Persistance", "carte");
    await p.getByRole("button", { name: "Ajouter une compétence principale" }).click();
    await p.keyboard.type("Animer une réunion"); await p.keyboard.press("Enter");
    await goSpace(p, "fiche"); await goSpace(p, "carte");
    expect(await p.locator("li[role=treeitem]").count()).toBe(1);
    await expect.poll(async () => (await p.evaluate(() => document.body.textContent)) ?? "", { timeout: 8000 }).toContain("Enregistré à");
    expect(projectId(p)).toBeTruthy();
  });
});

describe("G2-21 carte : panneau du nœud sélectionné", () => {
  it("le panneau montre le nœud, ses objectifs liés et les actions groupées ; la barre du haut reste courte", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    await p.locator("li[role=treeitem]").filter({ hasText: "Reformuler" }).last().click();
    const panel = p.locator("aside.nodepanel");
    expect(await panel.locator(".nodename").textContent()).toBe("Reformuler sans jugement");
    expect(await panel.locator("ul.chips").textContent()).toContain("Reformuler un désaccord sans jugement");
    expect(await panel.getByRole("group", { name: "Ajouter" }).getByRole("button").count()).toBe(4);
    expect(await panel.getByRole("group", { name: "Organiser" }).getByRole("button").count()).toBe(6);
    expect(await p.locator("[role=toolbar] button").allTextContents()).toEqual(["Ajouter une compétence principale", "Annuler", "Rétablir"]);
  });

  it("le panneau suit la sélection et les actions du panneau s'appliquent au nœud affiché", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    await p.locator("li[role=treeitem]").filter({ hasText: "Convenir" }).last().click();
    expect(await p.locator("aside.nodepanel .nodename").textContent()).toBe("Convenir d’une action");
    await p.locator("aside.nodepanel").getByRole("button", { name: "Monter", exact: true }).click();
    const order = () => p.$$eval("li[role=treeitem] > .label", (ls) => ls.map((l) => (l.childNodes[0]?.textContent ?? "").trim()));
    expect(await order()).toEqual(["Gérer un désaccord professionnel", "Identifier les faits", "Convenir d’une action", "Reformuler sans jugement"]);
    expect(await p.locator("aside.nodepanel .nodename").textContent()).toBe("Convenir d’une action"); // le panneau reste sur le même nœud
  });

  it("la sélection est conservée quand on change d'espace puis qu'on revient", async () => {
    const p = await fresh(app);
    await openExample(p, "carte");
    await p.locator("li[role=treeitem]").filter({ hasText: "Convenir" }).last().click();
    await goSpace(p, "objectifs"); await goSpace(p, "carte");
    expect(await p.locator("aside.nodepanel .nodename").textContent()).toBe("Convenir d’une action");
  });

  it("carte vide : pas de panneau, message d'aide", async () => {
    const p = await fresh(app);
    await createProject(p, "Vide", "carte");
    expect(await p.locator("aside.nodepanel").count()).toBe(0);
    expect(await p.locator(".map").textContent()).toContain("La carte est vide");
  });
});
