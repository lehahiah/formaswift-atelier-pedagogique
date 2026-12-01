import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright";
import { fresh, openExample, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app.close(); });

const unzipText = (file: string, part: string) => execFileSync("unzip", ["-p", file, part], { encoding: "utf8", maxBuffer: 1 << 26 });
const plain = (x: string) => x.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
const saveDownload = async (p: Page, click: () => Promise<void>) => {
  const [dl] = await Promise.all([p.waitForEvent("download"), click()]);
  const f = join(mkdtempSync(join(tmpdir(), "dossier-")), dl.suggestedFilename());
  await dl.saveAs(f); return { file: f, name: dl.suggestedFilename() };
};
const open = async (p: Page, version: "concepteur" | "apprenant") => {
  await openExample(p, "export");
  await p.waitForSelector("#h-dossier");
  await p.getByRole("tab", { name: version === "concepteur" ? "Version concepteur" : "Version apprenant" }).click();
};
const dossier = (p: Page) => p.locator("#h-dossier").locator("xpath=..");

describe("G2-18 dossier de conception dans l'application", () => {
  it("l'espace Export propose le dossier : deux versions, aperçu avec la carte et sa version textuelle", async () => {
    const p = await fresh(app);
    await open(p, "concepteur");
    const d = dossier(p);
    expect(await d.locator("figure.mapfig svg").count()).toBe(1);
    expect(await d.locator("figure.mapfig").getAttribute("aria-label")).toContain("Carte des compétences du projet");
    expect(await d.locator("h3", { hasText: "Version textuelle de la carte" }).count()).toBe(1);
    expect((await d.locator("article").innerText()).toLowerCase()).toContain("note interne du concepteur");
    await p.getByRole("tab", { name: "Version apprenant" }).click();
    const t = await d.locator("article").innerText();
    expect(t).not.toContain("Note interne"); expect(t).not.toContain("Alertes de conception"); expect(t.toLowerCase()).toContain("ce que vous saurez faire");
  });

  it("Word concepteur : fichier téléchargé, carte en image PNG réelle, note interne présente, copyright en pied de page", async () => {
    const p = await fresh(app);
    await open(p, "concepteur");
    const { file, name } = await saveDownload(p, () => p.getByRole("button", { name: "Exporter le dossier (Word)" }).click());
    expect(name).toMatch(/^[A-Za-z0-9 _-]+\.docx$/); expect(name).toContain("dossier de conception concepteur");
    const x = unzipText(file, "word/document.xml");
    expect(plain(x)).toContain("Note fictive réservée au concepteur");
    expect(x).toContain("Carte des compétences du projet");
    expect(plain(unzipText(file, "word/footer1.xml"))).toContain("© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.");
    const media = execFileSync("unzip", ["-Z1", file], { encoding: "utf8" }).split("\n").filter((f) => /word\/media\/.*\.png$/.test(f));
    expect(media.length).toBeGreaterThanOrEqual(3); // fond de couverture, logo, carte
    // la carte est une image réellement dessinée (pas un PNG vide) : plus grande qu'un aplat et à la bonne proportion
    const sizes = media.map((m) => { const b = execFileSync("unzip", ["-p", file, m], { maxBuffer: 1 << 26 }); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), n: b.length }; });
    const map = sizes.find((s) => s.w > 0 && s.w <= 4000 && s.w % 2 === 0 && s.n > 4000 && s.w !== 794 && s.w !== 1654);
    expect(map, JSON.stringify(sizes)).toBeTruthy();
    expect(await p.locator("[role=status]", { hasText: "Fichier Word produit" }).count()).toBeGreaterThan(0);
  });

  it("Word apprenant : ni la note interne ni les alertes, nulle part dans le fichier", async () => {
    const p = await fresh(app);
    await open(p, "apprenant");
    const { file, name } = await saveDownload(p, () => p.getByRole("button", { name: "Exporter le dossier (Word)" }).click());
    expect(name).toContain("dossier de conception apprenant");
    const dir = mkdtempSync(join(tmpdir(), "dz-"));
    const all = execFileSync("sh", ["-c", `cd ${dir} && unzip -qo "${file}" && cat word/*.xml`], { encoding: "utf8", maxBuffer: 1 << 26 });
    expect(all).not.toContain("Note fictive réservée"); expect(all).not.toContain("Alertes de conception");
    expect(plain(all)).toContain("Ce que vous saurez faire");
    expect(plain(all)).toContain("VERSION APPRENANT");
  });

  it("PDF par impression : carte, version textuelle et déroulé présents, copyright en pied de chaque page", async () => {
    const p = await fresh(app);
    await open(p, "concepteur");
    await p.evaluate(() => document.body.classList.add("printing-dossier"));
    await p.emulateMedia({ media: "print" });
    const buf = await p.pdf({ preferCSSPageSize: true });
    await p.emulateMedia({ media: "screen" });
    const f = join(mkdtempSync(join(tmpdir(), "dpdf-")), "d.pdf"); writeFileSync(f, buf);
    const text = execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8" });
    const pages = text.split("\f").filter((s) => s.trim());
    const flat = text.toLowerCase().replace(/\s+/g, "");
    expect(flat).toContain("versiontextuelledelacarte"); expect(flat).toContain("déroulépédagogique"); expect(text).toContain("Distinguer faits et interprétations");
    expect(text).toContain("Identifier les faits"); // texte de la carte vectorielle
    for (const pg of pages) expect(pg).toContain("Tous droits réservés");
    expect(readFileSync(f).length).toBeGreaterThan(5000);
    // le reste de l'application est masqué à l'impression
    expect(text).not.toContain("Accueil et projets");
  });

  it("la bibliothèque Word n'est pas chargée à l'ouverture de l'espace Export, malgré le dossier", async () => {
    const p = await fresh(app);
    const scripts: Promise<string>[] = [];
    p.on("response", (r) => { if (r.url().endsWith(".js")) scripts.push(r.text().catch(() => "")); });
    await open(p, "concepteur");
    await p.waitForTimeout(500);
    expect((await Promise.all(scripts)).some((t) => t.includes("word/document.xml"))).toBe(false);
  });

  it("un projet vide : les boutons sont désactivés et le texte l'explique", async () => {
    const p = await fresh(app);
    await p.getByLabel("Titre du projet").fill("Projet vide");
    await p.getByRole("button", { name: "Créer le projet" }).click();
    await p.waitForURL(/\/projet\/\?id=/);
    await p.evaluate(() => { window.location.hash = "export"; });
    await p.waitForSelector("#h-dossier");
    expect(await p.getByRole("button", { name: "Exporter le dossier (Word)" }).isDisabled()).toBe(true);
    expect(await p.getByRole("button", { name: "Imprimer le dossier (PDF)" }).isDisabled()).toBe(true);
    expect(await dossier(p).innerText()).toContain("Le projet est encore vide");
  });
});
