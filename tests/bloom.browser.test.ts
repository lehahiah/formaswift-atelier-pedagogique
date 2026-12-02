import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { fresh, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const dlg = (p: Page) => p.locator("dialog.bloom[open]");
const noHScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const openNew = async (p: Page) => { await p.getByRole("button", { name: "Choisir un verbe (taxonomie de Bloom)" }).first().click(); await dlg(p).waitFor(); };

describe("G2-24 choix du verbe d'action (taxonomie de Bloom)", () => {
  it("depuis le formulaire : aide au choix, marche, verbe, complément, phrase, puis l'intitulé est repris et l'objectif créé avec sa marche", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await openNew(p);
    expect(await dlg(p).getByRole("button", { name: /^\d/ }).count()).toBe(6);
    await dlg(p).getByRole("button", { name: "décomposer et trouver des liens" }).click();
    expect(await dlg(p).locator("[role=status]").first().textContent()).toContain("Marche conseillée : Analyser");
    expect(await dlg(p).locator(".bl-step.is-sugg").textContent()).toContain("Analyser");
    await dlg(p).getByRole("button", { name: "distinguer", exact: true }).click();
    const use = dlg(p).getByRole("button", { name: "Utiliser cet objectif" });
    expect(await use.isDisabled()).toBe(true); // complément manquant
    await dlg(p).locator("#bl-compl").fill("les faits des opinions dans un récit");
    expect(await dlg(p).locator(".bl-prev").textContent()).toContain("sera capable de distinguer les faits des opinions dans un récit");
    expect(await use.isEnabled()).toBe(true);
    await use.click();
    await expect.poll(() => p.locator("dialog.bloom[open]").count()).toBe(0);
    expect(await p.getByLabel("Nouvel objectif").inputValue()).toBe("Distinguer les faits des opinions dans un récit");
    await p.getByRole("button", { name: "Ajouter l'objectif" }).click();
    const card = p.locator('.objcard[data-label="Distinguer les faits des opinions dans un récit"]');
    expect(await card.locator(".badge", { hasText: "Marche 4 · Analyser" }).count()).toBe(1);
    await expect.poll(async () => (await savedData(p, projectId(p))).entities.objectives.some((o: any) => o.label === "Distinguer les faits des opinions dans un récit"), { timeout: 8000 }).toBe(true);
  });

  it("bulle d'explication : présente pour chaque verbe, liée au bouton, visible au survol et au clavier", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await openNew(p);
    const btn = dlg(p).getByRole("button", { name: "expliquer", exact: true });
    const id = await btn.getAttribute("aria-describedby");
    const tip = p.locator(`#${id}`);
    expect(await tip.getAttribute("role")).toBe("tooltip");
    expect(await tip.textContent()).toContain("Rendre une idée claire");
    expect(Number(await tip.evaluate((e) => getComputedStyle(e).opacity))).toBe(0);
    await btn.hover();
    await expect.poll(async () => Number(await tip.evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
    await p.mouse.move(0, 0);
    await btn.focus(); // au clavier
    await expect.poll(async () => Number(await tip.evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
  });

  it("fiche du verbe : sens, exemple, preuve observable et « Si vous hésitez » propre à la marche", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await openNew(p);
    await dlg(p).getByRole("button", { name: /^3/ }).click();
    await dlg(p).getByRole("button", { name: "appliquer", exact: true }).click();
    const t = await dlg(p).locator(".bl-detail").textContent();
    expect(t).toContain("Mettre en pratique une méthode connue");
    expect(t).toContain("Appliquer la méthode des quatre étapes");
    expect(t).toContain("Entre « Appliquer » et « Analyser »");
  });

  it("verbe personnalisé : non observable refusé avec explication ; verbe de la liste reconnu ; verbe libre accepté avec prudence", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await openNew(p);
    const input = dlg(p).locator("#bl-cv");
    await input.fill("comprendre"); await dlg(p).getByRole("button", { name: "Utiliser ce verbe" }).click();
    expect(await dlg(p).locator(".bl-msg.warn").textContent()).toContain("peu observable");
    await dlg(p).locator("#bl-compl").fill("la communication");
    expect(await dlg(p).getByRole("button", { name: "Utiliser cet objectif" }).isDisabled()).toBe(true);
    await input.fill("distinguer"); await input.press("Enter"); // Entrée dans le champ n'envoie rien d'autre
    expect(await dlg(p).locator(".bl-msg.soft").first().textContent()).toContain("marche 4");
    expect(await dlg(p).locator(".bl-step[aria-pressed=true]").textContent()).toContain("Analyser");
    await input.fill("négocier"); await input.press("Enter");
    expect(await dlg(p).locator(".bl-msg.soft").first().textContent()).toContain("Verbe ajouté");
    expect(await dlg(p).getByRole("button", { name: "Utiliser cet objectif" }).isEnabled()).toBe(true);
  });

  it("Échap et Annuler ferment sans rien changer", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await p.getByLabel("Nouvel objectif").fill("Texte déjà saisi");
    await openNew(p);
    await dlg(p).locator("#bl-compl").fill("autre chose");
    await p.keyboard.press("Escape");
    await expect.poll(() => p.locator("dialog.bloom[open]").count()).toBe(0);
    expect(await p.getByLabel("Nouvel objectif").inputValue()).toBe("Texte déjà saisi");
    await openNew(p);
    await dlg(p).getByRole("button", { name: "Annuler", exact: true }).click();
    expect(await p.getByLabel("Nouvel objectif").inputValue()).toBe("Texte déjà saisi");
    const d = await savedData(p, projectId(p));
    expect(d.entities.objectives).toHaveLength(3);
  });

  it("objectif existant : le verbe d'ouverture est repris ; « Utiliser » reformule sans changer l'identifiant ni les liens", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    const before = await savedData(p, projectId(p));
    const o = before.entities.objectives.find((x: any) => x.label === "Distinguer faits et interprétations");
    await p.locator('.objcard[data-label="Distinguer faits et interprétations"] button.objhead').click();
    await p.locator('.objcard[data-label="Distinguer faits et interprétations"]').getByRole("button", { name: "Choisir un verbe (taxonomie de Bloom)" }).click();
    await dlg(p).waitFor();
    // la fenêtre se remplit juste après son ouverture : on attend la valeur au lieu de la lire à l'instant de l'ouverture
    await expect.poll(() => dlg(p).locator("#bl-compl").inputValue()).toBe("faits et interprétations"); // verbe repris, complément prérempli
    await expect.poll(async () => (await dlg(p).locator(".bl-step[aria-pressed=true]").textContent()) ?? "").toContain("Analyser");
    await dlg(p).getByRole("button", { name: "relier", exact: true }).click();
    await dlg(p).getByRole("button", { name: "Utiliser cet objectif" }).click();
    await expect.poll(async () => (await savedData(p, projectId(p))).entities.objectives.find((x: any) => x.id === o.id)?.label, { timeout: 8000 }).toBe("Relier faits et interprétations");
    const after = await savedData(p, projectId(p));
    expect(after.entities.objectives.find((x: any) => x.id === o.id).nodeIds).toEqual(o.nodeIds);
  });

  it("objectif au verbe vague : la suggestion propose « Choisir un verbe d'action » qui ouvre le choix", async () => {
    const p = await fresh(app);
    await openExample(p, "objectifs");
    await p.getByLabel("Nouvel objectif").fill("Comprendre la communication non violente");
    await p.getByRole("button", { name: "Ajouter l'objectif" }).click();
    const c = p.locator('.objcard[data-label="Comprendre la communication non violente"]');
    await c.getByRole("button", { name: "Choisir un verbe d'action" }).click();
    await dlg(p).waitFor();
    await expect.poll(() => dlg(p).locator("#bl-compl").inputValue()).toBe("la communication non violente"); // la fenêtre se remplit juste après son ouverture
    await expect.poll(async () => (await dlg(p).locator(".bl-prev").textContent()) ?? "").toContain("Choisissez un verbe"); // « comprendre » n'est pas repris comme verbe
  });

  it("téléphone : la fenêtre tient dans l'écran, sans défilement horizontal, et les verbes se choisissent au toucher", async () => {
    const p = await fresh(app, { width: 390, height: 800, touch: true });
    await openExample(p, "objectifs");
    await p.getByRole("button", { name: "Choisir un verbe (taxonomie de Bloom)" }).first().tap();
    await dlg(p).waitFor();
    expect(await noHScroll(p)).toBe(true);
    const box = await dlg(p).boundingBox();
    expect(box!.width).toBeLessThanOrEqual(390);
    await dlg(p).getByRole("button", { name: "reformuler", exact: true }).tap();
    expect(await dlg(p).locator(".bl-detail").textContent()).toContain("Redire l'idée de l'autre");
  });
});
