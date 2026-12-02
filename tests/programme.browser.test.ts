import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright";
import { collapseParcours, createProject, download, fresh, goSpace, openExample, projectId, savedData, startApp, type App } from "./app-helpers.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

const openAll = (p: Page) => p.evaluate(() => document.querySelectorAll(".prog details.grp").forEach((d) => { (d as HTMLDetailsElement).open = true; }));
const fillAll = async (p: Page) => {
  await openAll(p);
  const v: Record<string, string> = {
    "offer-prerequisites": "Aucun prérequis de diplôme", "offer-accessDelay": "15 jours", "offer-financing": "Plan de développement des compétences", "offer-price": "1 200 € HT (fictif)",
    "offer-sanction": "Attestation de fin de formation", "offer-modalitiesText": "Présentiel, en groupe", "offer-methodsText": "Apports et simulations", "offer-trainers": "Alex Bernard, titre fictif", "offer-schedule": "9 h à 11 h", "offer-groupSize": "6 à 12",
    "offer-results": "Satisfaction 4,6 sur 5 (fictif)", "offer-updatedOn": "2026-12-01", "offer-refPedagogical": "Alex Bernard", "offer-refAdministrative": "Camille Martin",
    "org-name": "Cabinet Exemple (fictif)", "org-author": "Alex Martin", "org-contact": "Camille Martin, 04 00 00 00 00 (fictif)", "org-handicap": "Référent handicap : Sam Durand (fictif)", "org-rules": "Règlement remis avant l'inscription (fictif)",
  };
  for (const [id, val] of Object.entries(v)) await p.locator(`#f-${id}`).fill(val);
  await p.locator("#f-offer-recognition").selectOption("attestation");
};
const stateOf = (p: Page, label: string) => p.locator("ul.ml li", { hasText: label }).first().locator(".chip").textContent();
const pdfText = async (p: Page): Promise<{ text: string; pages: number }> => {
  await p.emulateMedia({ media: "print" });
  const buf = await p.pdf({ preferCSSPageSize: true });
  await p.emulateMedia({ media: "screen" });
  const dir = mkdtempSync(join(tmpdir(), "prog-")); const f = join(dir, "doc.pdf"); writeFileSync(f, buf);
  const text = execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8" });
  return { text, pages: (text.match(/\f/g) ?? []).length };
};

describe("G2-22 programme de formation et syllabus", () => {
  it("l'espace Export propose le programme : 19 mentions avec leur source, ce qui manque en rose, le document en aperçu", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.waitForSelector("#h-prog");
    expect(await p.locator("ul.ml li").count()).toBe(19);
    expect(await p.locator("#h-mentions").textContent()).toMatch(/Mentions renseignées : \d+ sur 19/);
    expect(await stateOf(p, "Objectifs")).toBe("Présent");
    expect(await stateOf(p, "Tarif")).toBe("Manquant");
    expect(await p.locator("ul.ml li", { hasText: "Tarif" }).locator(".src").textContent()).toContain("CT L6353-8");
    expect(await p.locator(".paper a.gap").count()).toBeGreaterThan(5);
    expect(await p.getByRole("button", { name: "Imprimer pour diffusion (PDF)" }).isDisabled()).toBe(true);
    expect(await p.getByRole("button", { name: "Imprimer un brouillon (PDF)" }).isEnabled()).toBe(true);
  });

  it("un clic sur une mention manquante, ou sur l'encadré rose du document, déplie le groupe et met le focus sur le champ", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.locator("ul.ml li", { hasText: "Tarif" }).getByRole("link").click();
    await expect.poll(() => p.evaluate(() => document.activeElement?.id)).toBe("f-offer-price");
    await p.locator(".paper a.gap", { hasText: "financement" }).click();
    await expect.poll(() => p.evaluate(() => document.activeElement?.id)).toBe("f-offer-financing");
  });

  it("saisir une mention l'enregistre dans le projet (fiche de l'offre), la fait passer à « Présent » et la place dans le document ; elle survit au rechargement", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await openAll(p);
    const before = Number((await p.locator("#h-mentions").textContent())!.match(/: (\d+) sur/)![1]!);
    await p.locator("#f-offer-price").fill("1 200 € HT par stagiaire");
    expect(await stateOf(p, "Tarif")).toBe("Présent");
    expect(await p.locator(".paper").textContent()).toContain("1 200 € HT par stagiaire");
    expect(Number((await p.locator("#h-mentions").textContent())!.match(/: (\d+) sur/)![1]!)).toBe(before + 1);
    await expect.poll(async () => (await savedData(p, projectId(p))).project.offer?.price, { timeout: 8000 }).toBe("1 200 € HT par stagiaire");
    await p.reload(); await p.waitForSelector("#h-prog");
    expect(await stateOf(p, "Tarif")).toBe("Présent");
  });

  it("certification RNCP ou RS : six champs, mention « Partiel » tant qu'il en manque, « Présent » quand tous sont renseignés ; absence de certification possible", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await openAll(p);
    expect(await p.locator("#f-offer-certification-label").count()).toBe(0);
    await p.locator("#f-offer-recognition").selectOption("rncp");
    expect(await p.locator("input[id^=f-offer-certification-]").count()).toBe(6);
    await p.locator("#f-offer-certification-label").fill("Titre fictif");
    expect(await stateOf(p, "reconnaissance")).toBe("Partiel");
    for (const [k, v] of [["code", "RNCP00000"], ["certifier", "Certificateur fictif"], ["level", "Niveau 4"], ["registeredOn", "2024-01-01"], ["nextSteps", "Aucune poursuite d'études"]] as [string, string][]) await p.locator(`#f-offer-certification-${k}`).fill(v);
    expect(await stateOf(p, "reconnaissance")).toBe("Présent");
    await p.locator("#f-offer-recognition").selectOption("none");
    expect(await stateOf(p, "reconnaissance")).toBe("Présent");
    expect(await p.locator(".paper").textContent()).toContain("Aucune reconnaissance particulière");
  });

  it("l'organisme est saisi une seule fois : contact, accessibilité et règlement intérieur servent tous les projets, sans entrer dans leur fichier JSON", async () => {
    const p = await fresh(app);
    await createProject(p, "Projet A", "export");
    await openAll(p);
    expect(await stateOf(p, "Contacts")).toBe("Manquant");
    await p.locator("#f-org-contact").fill("Relations stagiaires : 04 00 00 00 00 (fictif)");
    expect(await stateOf(p, "Contacts")).toBe("Présent");
    // un second projet reprend la fiche de l'organisme
    await p.goto(new URL("/", p.url()).href);
    await p.getByLabel("Titre du projet").fill("Projet B");
    await p.getByRole("button", { name: "Créer le projet" }).click();
    await p.waitForURL(/\/projet\/\?id=/); await collapseParcours(p);
    await goSpace(p, "export");
    expect(await stateOf(p, "Contacts")).toBe("Présent");
    expect(await p.locator(".paper").textContent()).toContain("Relations stagiaires : 04 00 00 00 00 (fictif)");
    const json = await download(p, () => p.getByRole("button", { name: "Télécharger une sauvegarde" }).click());
    expect(json).not.toContain("Relations stagiaires");
  });

  it("toutes les mentions renseignées : l'impression pour diffusion s'active, sans jamais afficher « conforme » comme verdict", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await fillAll(p);
    expect(await p.locator("#h-mentions").textContent()).toContain("19 sur 19");
    expect(await p.locator("[role=status]", { hasText: "Toutes les mentions" }).first().textContent()).toContain("La conformité reste appréciée par l'auditeur");
    expect(await p.getByRole("button", { name: "Imprimer pour diffusion (PDF)" }).isEnabled()).toBe(true);
    expect(await p.locator(".paper a.gap").count()).toBe(0);
  });

  it("syllabus : marche de Bloom de chaque objectif, plan développé, alignement objectifs, activités et évaluations, référents", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.getByRole("tab", { name: /Syllabus/ }).click();
    expect(await p.locator("ul.ml li").count()).toBe(8);
    const doc = await p.locator(".paper").textContent();
    expect(doc).toContain("Marche 4 · Analyser");
    expect(doc).toContain("Marche 2 · Comprendre");
    expect(doc).toContain("Plan développé");
    expect(doc).toContain("Alignement objectifs, activités, évaluations");
    expect(doc).toContain("Classe les faits sans attribuer d’intention");
    expect(await p.locator(".paper table").count()).toBe(3); // objectifs (G2-25), plan développé, alignement
  });

  it("PDF : seul le document est imprimé, avec le copyright en pied de chaque page et les mentions manquantes en « À compléter » pour un brouillon", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.evaluate(() => { (window as any).__printed = 0; window.print = () => { (window as any).__printed++; }; });
    await p.getByRole("button", { name: "Imprimer un brouillon (PDF)" }).click();
    expect(await p.evaluate(() => (window as any).__printed)).toBe(1);
    expect(await p.evaluate(() => document.body.classList.contains("printing"))).toBe(true);
    const { text, pages } = await pdfText(p);
    expect(text).toContain("Exemple : Gérer un désaccord professionnel");
    expect(text).toContain("À compléter");
    expect(text).toContain("BROUILLON");
    expect(text).toContain("Distinguer faits et interprétations");
    expect(text).not.toContain("Nouveau projet"); // pas de barre latérale
    expect(text).not.toContain("Parcours :");      // pas de parcours
    expect((text.match(/© 2026 FormaSwift, www\.formaswift\.com\. Tous droits réservés\./g) ?? []).length).toBeGreaterThanOrEqual(pages);
    await p.evaluate(() => document.body.classList.remove("printing"));
  });

  it("PDF pour diffusion : aucun « À compléter » ni mention de brouillon dans le document imprimé", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await fillAll(p);
    await p.evaluate(() => { (window as any).__printed = 0; window.print = () => { (window as any).__printed++; }; });
    await p.getByRole("button", { name: "Imprimer pour diffusion (PDF)" }).click();
    expect(await p.evaluate(() => (window as any).__printed)).toBe(1);
    const { text } = await pdfText(p);
    expect(text).toContain("1 200 € HT (fictif)");
    expect(text).toContain("Camille Martin, 04 00 00 00 00 (fictif)"); // fiche de l'organisme reprise
    expect(text).not.toContain("À compléter");
    expect(text).not.toContain("BROUILLON");
    await p.evaluate(() => document.body.classList.remove("printing"));
  });

  it("téléphone : l'espace Export tient dans l'écran, sans défilement horizontal", async () => {
    const p = await fresh(app, { width: 390, height: 800, touch: true });
    await openExample(p, "export");
    await p.waitForSelector("#h-prog");
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});

describe("G2-18 export Word depuis l'application", () => {
  const unzipText = (file: string, part: string) => execFileSync("unzip", ["-p", file, part], { encoding: "utf8", maxBuffer: 1 << 26 }).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
  const saveDownload = async (p: Page, click: () => Promise<void>) => {
    const [dl] = await Promise.all([p.waitForEvent("download"), click()]);
    const f = join(mkdtempSync(join(tmpdir(), "word-")), dl.suggestedFilename());
    await dl.saveAs(f); return { file: f, name: dl.suggestedFilename() };
  };

  it("brouillon Word : fichier téléchargé, nom sans accent, mentions manquantes en « À compléter », copyright en pied de page", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.waitForSelector("#h-prog");
    const { file, name } = await saveDownload(p, () => p.getByRole("button", { name: "Exporter un brouillon (Word)" }).click());
    expect(name).toMatch(/^[A-Za-z0-9 _-]+\.docx$/);
    expect(name).toContain("programme brouillon");
    const t = unzipText(file, "word/document.xml");
    expect(t).toContain("BROUILLON"); expect(t).toContain("À compléter : tarif");
    expect(t).toContain("Distinguer faits et interprétations");
    expect(unzipText(file, "word/footer1.xml")).toContain("© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.");
    expect(t).toContain("PROGRAMME DE FORMATION"); expect(t).toContain("BROUILLON"); // page de garde
    expect((execFileSync("unzip", ["-l", file], { encoding: "utf8" }).match(/word\/media\//g) ?? []).length).toBeGreaterThanOrEqual(2); // fond de couverture et logo
    expect(await p.locator("[role=status]", { hasText: "Fichier Word produit" }).count()).toBeGreaterThan(0);
  });

  it("« pour diffusion » : désactivé tant qu'il manque une mention ; une fois tout renseigné, le Word n'a plus aucun « À compléter » et reprend la fiche de l'organisme", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    expect(await p.getByRole("button", { name: "Exporter pour diffusion (Word)" }).isDisabled()).toBe(true);
    await fillAll(p);
    expect(await p.getByRole("button", { name: "Exporter pour diffusion (Word)" }).isEnabled()).toBe(true);
    const { file } = await saveDownload(p, () => p.getByRole("button", { name: "Exporter pour diffusion (Word)" }).click());
    const t = unzipText(file, "word/document.xml");
    expect(t).not.toContain("À compléter"); expect(t).not.toContain("BROUILLON");
    expect(t).toContain("1 200 € HT (fictif)"); expect(t).toContain("Camille Martin, 04 00 00 00 00 (fictif)");
  });

  it("syllabus Word : plan développé avec format, marche de Bloom, tableau d'alignement", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.getByRole("tab", { name: /Syllabus/ }).click();
    const { file, name } = await saveDownload(p, () => p.getByRole("button", { name: "Exporter un brouillon (Word)" }).click());
    expect(name).toContain("syllabus brouillon");
    const t = unzipText(file, "word/document.xml");
    expect(t).toContain("Marche 4 · Analyser"); expect(t).toContain("Plan développé"); expect(t).toContain("Alignement objectifs, activités, évaluations");
    expect((execFileSync("unzip", ["-p", file, "word/document.xml"], { encoding: "utf8" }).match(/<w:tbl>/g) ?? []).length).toBe(3); // objectifs (G2-25), plan développé, alignement
  });
});

describe("G2-18 poids : la bibliothèque Word est chargée à la demande", () => {
  it("absente au chargement de l'accueil et de l'espace Export, chargée seulement au clic sur « Exporter … (Word) »", async () => {
    const p = await fresh(app);
    const scripts: Promise<string>[] = [];
    p.on("response", (r) => { if (r.url().endsWith(".js")) scripts.push(r.text().catch(() => "")); });
    const hasDocx = async () => (await Promise.all(scripts)).some((t) => t.includes("word/document.xml"));
    await openExample(p, "export");
    await p.waitForSelector("#h-prog");
    await p.waitForTimeout(500);
    expect(await hasDocx()).toBe(false);
    await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Exporter un brouillon (Word)" }).click()]);
    await p.waitForTimeout(300);
    expect(await hasDocx()).toBe(true);
  });
});

describe("G2-18 « Établi par » : structure et personne sur chaque document", () => {
  const saveDl = async (p: Page, click: () => Promise<void>) => { const [dl] = await Promise.all([p.waitForEvent("download"), click()]); const f = join(mkdtempSync(join(tmpdir(), "etabli-")), dl.suggestedFilename()); await dl.saveAs(f); return f; };
  const x = (f: string, part: string) => execFileSync("unzip", ["-p", f, part], { encoding: "utf8", maxBuffer: 1 << 26 }).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");

  it("sans structure ni personne : encadrés « À compléter » cliquables dans le document, diffusion impossible même si toutes les mentions sont là", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.waitForSelector("#h-prog");
    expect(await p.locator(".progdoc a.gap", { hasText: "nom de la structure" }).count()).toBeGreaterThan(0);
    await p.locator(".progdoc a.gap", { hasText: "nom de la structure" }).first().click();
    await p.waitForFunction(() => document.activeElement?.id === "f-org-name");
    await fillAll(p);
    await p.locator("#f-org-name").fill(""); await p.locator("#f-org-author").fill("");
    expect(await p.locator("#h-mentions").textContent()).toContain("19 sur 19");
    expect(await p.getByRole("button", { name: "Exporter pour diffusion (Word)" }).isDisabled()).toBe(true);
    expect(await p.locator("#h-mentions").locator("xpath=..").textContent()).toContain("Établi par");
    await p.locator("#f-org-name").fill("Cabinet Exemple"); await p.locator("#f-org-author").fill("Alex Martin");
    expect(await p.getByRole("button", { name: "Exporter pour diffusion (Word)" }).isEnabled()).toBe(true);
  });

  it("Word : structure et personne sur la page de garde, dans l'en-tête de chaque page et sous le titre ; même chose pour le dossier de conception", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.waitForSelector("#h-prog");
    await p.locator("#f-org-name").fill("Cabinet Exemple"); await p.locator("#f-org-author").fill("Alex Martin");
    const f = await saveDl(p, () => p.getByRole("button", { name: "Exporter un brouillon (Word)" }).click());
    expect(x(f, "word/header1.xml")).toContain("Établi par Cabinet Exemple, Alex Martin");
    expect(x(f, "word/document.xml")).toContain("Établi par : Cabinet Exemple, Alex Martin");
    const g = await saveDl(p, () => p.getByRole("button", { name: "Exporter le dossier (Word)" }).click());
    expect(x(g, "word/header1.xml")).toContain("Établi par Cabinet Exemple, Alex Martin");
    expect((x(g, "word/document.xml").match(/Établi par : Cabinet Exemple, Alex Martin/g) ?? []).length).toBeGreaterThanOrEqual(2); // couverture et sous le titre
  });

  it("PDF imprimé : « Établi par … » en haut de chaque page, et la fiche sert à tous les projets", async () => {
    const p = await fresh(app);
    await openExample(p, "export");
    await p.waitForSelector("#h-prog");
    await p.locator("#f-org-name").fill("Cabinet Exemple"); await p.locator("#f-org-author").fill("Alex Martin");
    // window.print est neutralisé : on conserve l'état d'impression réel (classe du corps et en-tête injecté) pour en faire le PDF
    await p.evaluate(() => { window.print = () => {}; });
    await p.getByRole("button", { name: "Imprimer un brouillon (PDF)" }).click();
    const { text, pages } = await pdfText(p);
    expect(pages).toBeGreaterThan(1); // au moins deux pages : l'en-tête, pas seulement le premier paragraphe, porte la mention
    for (const pg of text.split("\f").filter((t) => t.trim())) expect(pg).toContain("Établi par Cabinet Exemple, Alex Martin");
    // l'organisme est saisi une seule fois : un autre projet le reprend
    await p.goto(app.base + "/");
    await createProject(p, "Autre projet", "export");
    expect(await p.locator("#f-org-name").inputValue()).toBe("Cabinet Exemple");
    expect(await p.locator("#f-org-author").inputValue()).toBe("Alex Martin");
  });
});
