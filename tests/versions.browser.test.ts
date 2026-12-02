import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright";
import { fresh, goSpace, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const act = (p: Page, title: string) => p.locator(".sc-act").filter({ has: p.locator(`input[value="${title}"]`) });
const saved = (p: Page) => savedData(p, projectId(p));
const panel = (p: Page) => p.locator("section.adapt");
const txt = async (l: { textContent(): Promise<string | null> }) => ((await l.textContent()) ?? "").replace(/\u00a0/g, " ");
const plain = (x: string) => x.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

async function adaptExample(p: Page) {
  await openExample(p, "activites");
  await p.getByRole("button", { name: "+ Adapter pour un groupe" }).click();
  const dlg = p.locator("dialog.vdlg[open]");
  await dlg.getByLabel("Nom du groupe").fill("Groupe managers");
  await dlg.getByRole("button", { name: "Créer la version" }).click();
  await p.waitForSelector("section.adapt");
  await panel(p).getByLabel("Besoins du groupe").pressSequentially("Managers déjà formés à l'écoute : besoin de pratique.");
}
const nextStep = (p: Page) => panel(p).locator(".astep.next .astep-h");

describe("G2-31 versions adaptées dans l'application", () => {
  it("créer une version en un clic : nom déjà proposé, puis guidage en trois étapes", async () => {
    const p = await fresh(app);
    await openExample(p, "activites");
    expect(await p.locator(".vbar .vhint").textContent()).toContain("sans toucher à votre version de référence");
    await p.getByRole("button", { name: "+ Adapter pour un groupe" }).click();
    const dlg = p.locator("dialog.vdlg[open]");
    expect(await dlg.getByLabel("Nom du groupe").inputValue()).toBe("Groupe 1");
    expect(await dlg.locator("input, textarea, select").count()).toBe(1); // un seul champ : rien d'inutile à ce moment-là
    await dlg.getByLabel("Nom du groupe").press("Enter");
    await p.waitForSelector("section.adapt");
    expect(await p.locator(".vbar").getByRole("button", { name: "Groupe 1" }).getAttribute("aria-pressed")).toBe("true");
    expect(await nextStep(p).textContent()).toContain("Notez les besoins du groupe");
    expect(await panel(p).locator(".astep").count()).toBe(3);
    expect(await panel(p).locator("details[open]").count()).toBe(0); // le facultatif est replié
  });

  it("le guide avance : besoins notés, puis déroulé modifié, puis raison choisie en un clic", async () => {
    const p = await fresh(app);
    await adaptExample(p);
    expect(await panel(p).getByLabel("Besoins du groupe").inputValue()).toBe("Managers déjà formés à l'écoute : besoin de pratique."); // la saisie n'est pas interrompue
    await expect.poll(() => nextStep(p).textContent(), { timeout: 5000 }).toContain("Modifiez le déroulé");
    await act(p, "Simulation guidée").getByLabel("Durée en minutes").fill("60");
    await act(p, "Simulation guidée").getByLabel("Durée en minutes").press("Enter");
    await expect.poll(() => nextStep(p).textContent(), { timeout: 5000 }).toContain("Dites pourquoi (0 sur 1)");
    await panel(p).locator("ul.adiff li").first().getByRole("button", { name: "Besoin de pratique" }).click();
    await expect.poll(() => panel(p).locator(".astep.next").count(), { timeout: 5000 }).toBe(0);
    expect(await panel(p).locator(".astep.done").count()).toBe(3);
    expect(await panel(p).locator("ul.adiff li").first().getByRole("textbox").inputValue()).toBe("Besoin de pratique");
    await expect.poll(async () => Object.values((await saved(p)).entities.variants[1].justifications ?? {}), { timeout: 8000 }).toEqual(["Besoin de pratique"]);
    expect((await saved(p)).entities.variants[1].needs).toBe("Managers déjà formés à l'écoute : besoin de pratique.");
  });

  it("créer une version : la copie est choisie, le panneau d'adaptation s'affiche, aucun écart au départ", async () => {
    const p = await fresh(app);
    await adaptExample(p);
    expect(await p.locator(".vbar").getByRole("button", { name: "Groupe managers" }).getAttribute("aria-pressed")).toBe("true");
    expect(await p.locator(".vbar").getByRole("button", { name: "Référence" }).getAttribute("aria-pressed")).toBe("false");
    expect(await panel(p).locator("h3").textContent()).toBe("Adaptation au groupe : Groupe managers");
    expect(await panel(p).textContent()).toContain("Les changements apparaîtront ici.");
    expect(await p.locator(".sc-act").count()).toBe(5);
    await expect.poll(async () => (await saved(p)).entities.variants.length, { timeout: 8000 }).toBe(2);
  });

  it("modifier la version relève l'écart, la justification est enregistrée, la référence reste intacte", async () => {
    const p = await fresh(app);
    await adaptExample(p);
    const d = act(p, "Simulation guidée").getByLabel("Durée en minutes");
    await d.fill("60"); await d.press("Enter");
    const item = panel(p).locator("ul.adiff li").first();
    await expect.poll(() => txt(item), { timeout: 5000 }).toContain("« Simulation guidée » : 30 min → 60 min (+30 min)");
    expect(await panel(p).locator(".adur").textContent()).toContain("(référence 2 h 00, écart +30 min)");
    await item.getByRole("textbox").fill("Le groupe a besoin de plus de pratique.");
    await item.getByRole("textbox").blur();
    await expect.poll(async () => Object.values((await saved(p)).entities.variants[1].justifications ?? {}), { timeout: 8000 }).toEqual(["Le groupe a besoin de plus de pratique."]);
    const data = await saved(p);
    const refSeq = new Set(data.entities.sequences.filter((s: { variantId: string }) => s.variantId === data.entities.variants[0].id).map((s: { id: string }) => s.id));
    expect(data.entities.activities.find((a: { title: string; sequenceId: string }) => a.title === "Simulation guidée" && refSeq.has(a.sequenceId)).durationMin).toBe(30); // la référence
    // revenir à la référence : déroulé d'origine, pas de panneau d'adaptation
    await p.locator(".vbar").getByRole("button", { name: "Référence" }).click();
    expect(await panel(p).count()).toBe(0);
    expect(await act(p, "Simulation guidée").getByLabel("Durée en minutes").inputValue()).toBe("30");
  });

  it("niveau visé propre au groupe : choisi dans le panneau, il devient un écart", async () => {
    const p = await fresh(app);
    await adaptExample(p);
    await panel(p).locator("details.alv summary").click();
    const row = panel(p).locator(".alv-row", { hasText: "Distinguer faits et interprétations" });
    await row.getByLabel("Niveau pour ce groupe").selectOption("5");
    await expect.poll(() => txt(panel(p).locator("ul.adiff")), { timeout: 5000 }).toContain("niveau visé 4 · Analyser → 5 · Évaluer");
  });

  it("les documents de la version portent sa mention ; le syllabus détaille les adaptations, le programme non ; le Word aussi", async () => {
    const p = await fresh(app);
    await adaptExample(p);
    await act(p, "Simulation guidée").getByLabel("Durée en minutes").fill("60");
    await act(p, "Simulation guidée").getByLabel("Durée en minutes").press("Enter");
    await expect.poll(() => panel(p).locator("ul.adiff li").count(), { timeout: 5000 }).toBe(1);
    await goSpace(p, "export");
    const paper = p.locator(".prog-view .paper");
    expect(await paper.textContent()).toContain("Version adaptée : Groupe managers");
    expect(await paper.textContent()).not.toContain("Adaptations au groupe");
    await p.getByRole("tab", { name: /Syllabus/ }).click();
    await expect.poll(() => paper.textContent(), { timeout: 5000 }).toContain("Adaptations au groupe");
    expect(await txt(paper)).toContain("« Simulation guidée » : 30 min → 60 min (+30 min)");
    expect(await paper.textContent()).toContain("60 min");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: /Exporter.*Word/ }).first().click()]);
    expect(dl.suggestedFilename()).toContain("Groupe managers");
    const f = join(mkdtempSync(join(tmpdir(), "version-")), dl.suggestedFilename());
    await dl.saveAs(f);
    const xml = plain(execFileSync("unzip", ["-p", f, "word/document.xml"], { encoding: "utf8", maxBuffer: 1 << 26 }));
    expect(xml).toContain("Version adaptée : Groupe managers");
    expect(xml).toContain("Adaptations au groupe");
    expect(xml).toContain("Managers déjà formés à l'écoute : besoin de pratique.");
    // la version choisie est la même dans tout le projet : le sélecteur est aussi dans l'export
    await p.locator(".vbar").first().getByRole("button", { name: "Référence" }).click();
    await expect.poll(() => paper.textContent(), { timeout: 5000 }).not.toContain("Version adaptée");
  });

  it("supprimer la version ramène à la référence ; « Annuler » la fait revenir", async () => {
    const p = await fresh(app);
    await adaptExample(p);
    await panel(p).locator("details.amanage summary").click();
    await panel(p).getByRole("button", { name: "Supprimer cette version" }).click();
    await p.locator("dialog[open]").getByRole("button", { name: "Supprimer la version" }).click();
    expect(await panel(p).count()).toBe(0);
    expect(await p.locator(".vbar").getByRole("button", { name: "Groupe managers" }).count()).toBe(0);
    await expect.poll(async () => (await saved(p)).entities.variants.length, { timeout: 8000 }).toBe(1);
    await p.getByRole("button", { name: "Annuler", exact: true }).first().click();
    await expect.poll(() => p.locator(".vbar").getByRole("button", { name: "Groupe managers" }).count(), { timeout: 5000 }).toBe(1);
  });

  it("sur téléphone, le sélecteur de versions et le panneau restent lisibles sans défilement horizontal", async () => {
    const p = await fresh(app, { width: 390, height: 844, touch: true });
    await adaptExample(p);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
  });
});
