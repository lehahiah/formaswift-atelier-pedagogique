import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { createProject, fresh, goSpace, openExample, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app.close(); });

const visible = (p: Page) => p.evaluate(() => document.body.innerText);

describe("Audit du 02/12 : corrections rapides", () => {
  it("un bouton « Aide et contact » est présent partout ; dans un projet, l'aide parle de l'espace courant, montre un exemple et la façon de joindre FormaSwift", async () => {
    const p = await fresh(app);
    await p.getByRole("button", { name: "Aide et contact" }).click();
    const dlg = p.locator("dialog.helpdlg[open]");
    expect(await dlg.locator("h2").textContent()).toBe("Bien démarrer");
    expect(await dlg.getByRole("link", { name: "www.formaswift.com" }).getAttribute("href")).toBe("https://www.formaswift.com");
    await dlg.getByRole("button", { name: "Fermer" }).click();
    expect(await p.locator("dialog.helpdlg[open]").count()).toBe(0);
    await openExample(p, "carte");
    await p.locator(".headbtns").getByRole("button", { name: "Aide" }).click();
    expect(await dlg.locator("h2").textContent()).toBe("Carte des compétences");
    expect(await dlg.textContent()).toContain("Importer un référentiel");
    await dlg.locator("summary").click();
    expect(await dlg.locator("details li").count()).toBeGreaterThan(1); // l'exemple de l'étape
    await p.keyboard.press("Escape");
    expect(await p.locator("dialog.helpdlg[open]").count()).toBe(0);
    await goSpace(p, "export");
    await p.getByRole("button", { name: "Aide et contact" }).click();
    expect(await dlg.locator("h2").textContent()).toBe("Documents et sauvegarde");
  });

  it("sur téléphone, l'aide est dans la barre du haut", async () => {
    const p = await fresh(app, { width: 390, height: 844, touch: true });
    await p.locator(".mobilebar").getByRole("button", { name: "Aide et contact" }).click();
    expect(await p.locator("dialog.helpdlg[open] h2").textContent()).toBe("Bien démarrer");
  });

  it("le panneau du parcours, ouvert après la création, se réduit dès qu'on change d'espace", async () => {
    const p = await fresh(app);
    await p.getByLabel("Titre du projet").fill("Essai");
    await p.getByRole("button", { name: "Créer le projet" }).click();
    await p.waitForURL(/\/projet\/\?id=/);
    const w = p.locator("aside.parcours");
    await expect.poll(() => w.getAttribute("data-open"), { timeout: 5000 }).toBe("true");
    await goSpace(p, "carte");
    await expect.poll(() => w.getAttribute("data-open"), { timeout: 5000 }).toBe("false");
  });

  it("plus de jargon technique ni de texte d'outil inachevé dans les écrans principaux", async () => {
    const p = await fresh(app);
    const home = await visible(p);
    await createProject(p, "Jargon", "vue");
    const texts = [home];
    for (const s of ["vue", "carte", "objectifs", "activites", "export"] as const) { await goSpace(p, s); texts.push(await visible(p)); }
    const all = texts.join("\n");
    for (const w of ["JSON", "SVG", "nœud", "sans objet", "prochains lots", "Variantes"]) expect(all, w).not.toContain(w);
  });

  it("les listes « Lieu à préciser » et « Format à préciser » sont lisibles en entier", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    const sel = p.locator("select[aria-label='Lieu']").first();
    const fits = await sel.evaluate((e) => { const s = e as HTMLSelectElement; const c = document.createElement("canvas").getContext("2d")!; c.font = getComputedStyle(s).font; return c.measureText(s.options[s.selectedIndex]!.text).width + 28 <= s.clientWidth; });
    expect(fits).toBe(true);
  });
});
