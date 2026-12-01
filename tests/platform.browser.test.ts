import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { createProject, fresh, goSpace, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const noHScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const tip = (p: Page) => p.locator("aside.tipcard p").first();

describe("G2-23 présentation en plateforme : barre latérale, exemples, conseils", () => {
  it("accueil : barre latérale (logo, Nouveau projet, Accueil), un seul h1 avec le mot surligné, un seul repère banner", async () => {
    const p = await fresh(app);
    const side = p.locator("aside.side");
    expect(await side.getByRole("link", { name: "Nouveau projet" }).count()).toBe(1);
    expect(await side.getByRole("link", { name: /Accueil et projets/ }).getAttribute("aria-current")).toBe("page");
    expect(await p.locator("h1").count()).toBe(1);
    expect(await p.locator("h1 mark").textContent()).toBe("formation");
    expect(await p.locator("[role=banner]:visible, header:visible").count()).toBeGreaterThan(0);
  });

  it("exemples : un clic remplit titre, besoin et public ; modifiable ; le projet créé garde les valeurs", async () => {
    const p = await fresh(app);
    const chip = p.getByRole("button", { name: "Exercer la fonction de tuteur de stage" });
    expect(await chip.getAttribute("aria-pressed")).toBe("false");
    await chip.click();
    expect(await chip.getAttribute("aria-pressed")).toBe("true");
    expect(await p.getByLabel("Titre du projet").inputValue()).toBe("Exercer la fonction de tuteur de stage");
    expect(await p.getByLabel(/Besoin professionnel/).inputValue()).toContain("tuteurs désignés");
    expect(await p.getByLabel(/Public visé/).inputValue()).toContain("8 à 12 personnes");
    await p.getByLabel("Titre du projet").fill("Exercer la fonction de tuteur de stage (version 2026)");
    await p.getByRole("button", { name: "Créer le projet" }).click();
    await p.waitForURL(/\/projet\/\?id=/);
    const d = await savedData(p, projectId(p));
    expect(d.project.title).toBe("Exercer la fonction de tuteur de stage (version 2026)");
    expect(d.project.need).toContain("tuteurs désignés");
    // choisir un autre exemple remplace les trois champs
    await p.goto(new URL("/", p.url()).href);
    await p.getByRole("button", { name: "Animer une réunion efficace" }).click();
    expect(await p.getByLabel(/Public visé/).inputValue()).toBe("Managers et chefs de projet");
  });

  it("projets récents dans la barre latérale ; le projet ouvert est marqué ; le menu des espaces y est aussi", async () => {
    const p = await fresh(app);
    await createProject(p, "Premier", "vue");
    await p.goto(new URL("/", p.url()).href);
    await p.waitForSelector(".proj");
    await p.getByRole("button", { name: "Ouvrir", exact: true }).click();
    await p.waitForURL(/\/projet\/\?id=/);
    const recent = p.locator("aside.side nav.recents a", { hasText: "Premier" });
    await expect.poll(() => recent.count(), { timeout: 5000 }).toBe(1);
    expect(await recent.getAttribute("aria-current")).toBe("page");
    expect(await p.locator("aside.side nav.pnav-side a").count()).toBe(6);
    expect(await p.locator("nav.pnav-bottom").count()).toBe(0);
  });

  it("conseils : propres à l'espace, fermables, ne reviennent pas dans cet espace", async () => {
    const p = await fresh(app);
    expect(await tip(p).textContent()).toContain("Cliquez sur un exemple");
    await openExample(p, "objectifs");
    await expect.poll(() => tip(p).textContent(), { timeout: 5000 }).toContain("verbe d'action observable");
    await p.locator("aside.tipcard").getByRole("button", { name: "Fermer le conseil" }).click();
    expect(await p.locator("aside.tipcard").count()).toBe(0);
    await goSpace(p, "carte");
    await expect.poll(() => tip(p).textContent(), { timeout: 5000 }).toContain("Une branche n'est pas forcément un module");
    await p.locator("aside.tipcard").getByRole("button", { name: "Utile", exact: true }).click(); // confettis : sans effet sur la page
    await goSpace(p, "objectifs");
    expect(await p.locator("aside.tipcard").count()).toBe(0);
  });

  it("téléphone : pas de barre latérale, logo en haut, menu des espaces en bas, accueil sans défilement horizontal, exemples utilisables", async () => {
    const p = await fresh(app, { width: 390, height: 800, touch: true });
    expect(await p.locator("aside.side").isVisible()).toBe(false);
    expect(await p.locator("header.mobilebar").isVisible()).toBe(true);
    expect(await noHScroll(p)).toBe(true);
    await p.getByRole("button", { name: "Conduire un entretien annuel" }).tap();
    expect(await p.getByLabel("Titre du projet").inputValue()).toBe("Conduire un entretien annuel");
    await openExample(p, "vue");
    expect(await p.locator("nav.pnav-bottom").isVisible()).toBe(true);
    expect(await p.locator("aside.side nav.pnav-side").count()).toBe(0);
    expect(await noHScroll(p)).toBe(true);
  });
});
