import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { fresh, openExample, projectId, savedData, settled, startApp, type App } from "./app-helpers.ts";
import { tightReferentiel } from "./pdf-fixture.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app.close(); });

const html = (body: string) => `<!doctype html><meta charset="utf-8"><style>body{font:12pt Arial;margin:25mm}table{border-collapse:collapse;width:100%}td,th{border:1px solid #444;padding:6px;vertical-align:top;text-align:left;width:50%}</style>${body}`;
const makePdf = async (body: string): Promise<Buffer> => {
  const p = await app.browser.newPage();
  await p.setContent(html(body));
  const buf = await p.pdf({ format: "A4" });
  await p.close();
  return buf;
};
const FICHE = `<h1>Fiche fictive de certification</h1>
<p><b>Objectifs et contexte de la certification :</b></p>
<p>La certification répond à un besoin du secteur de la formation. Concevoir un parcours demande du temps et de la méthode, ce texte ne doit donner aucun objectif.</p>
<p><b>Compétences attestées :</b></p>
<p>Préparer un atelier à partir des attentes du commanditaire, en identifiant le public afin d'adapter les contenus et de fixer les objectifs de la séance de travail.</p>
<p>Animer une séquence en respectant le temps prévu afin de garder l'attention du groupe pendant toute la durée de l'atelier.</p>
<p><b>Modalités d'évaluation :</b></p>
<p>Une mise en situation de deux heures devant un jury.</p>`;
const TABLE = `<h2>Référentiel d'activités fictif</h2>
<table><tr><th>Compétences</th><th>Critères d'évaluation</th></tr>
<tr><td>Préparer la réunion en identifiant les participants et en rédigeant l'ordre du jour de la séance</td><td>L'ordre du jour est transmis aux participants quarante-huit heures avant la réunion</td></tr>
<tr><td>Animer les échanges en reformulant les positions exprimées</td><td>Chaque décision est notée avec un responsable et une échéance précise</td></tr></table>`;

const open = async (p: Page) => { await openExample(p, "carte"); await p.getByRole("button", { name: "Importer un référentiel" }).click(); };
const pick = (p: Page, name: string, buffer: Buffer, mimeType = "application/pdf") => p.locator("#ref-pdf").setInputFiles({ name, mimeType, buffer });
const msg = (p: Page) => p.locator(".refimp [role=alert]");

describe("G2-27 import d'un référentiel depuis un PDF", () => {
  it("fiche en PDF : le texte lu est montré, paragraphes recollés, puis les compétences attestées sont reconnues", async () => {
    const p = await fresh(app);
    await open(p);
    await pick(p, "fiche-fictive.pdf", await makePdf(FICHE));
    await p.waitForFunction(() => (document.querySelector("#ref-text") as HTMLTextAreaElement).value.includes("Animer une séquence"));
    const text = await p.locator("#ref-text").inputValue();
    expect(text).toContain("Compétences attestées :");
    expect(text).toMatch(/Préparer un atelier à partir des attentes du commanditaire, en identifiant le public afin d'adapter les contenus et de fixer les objectifs de la séance de travail\./); // recollé sur une seule ligne
    expect(await p.locator("#ref-name").inputValue()).toBe("fiche-fictive"); // nom proposé d'après le fichier
    expect(await p.locator(".refimp").textContent()).toContain("1 page(s) lue(s)");
    await p.getByRole("button", { name: "Analyser le texte" }).click();
    await p.waitForSelector(".refit");
    const objs = await p.locator("textarea[aria-label^='Texte retenu, Objectifs']").evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
    expect(objs).toEqual(["Préparer un atelier à partir des attentes du commanditaire, en identifiant le public", "Animer une séquence en respectant le temps prévu"]);
  });

  it("tableau en PDF : colonnes lues l'une après l'autre ; compétences et critères sont reconnus ; cellules sur plusieurs lignes recollées", async () => {
    const p = await fresh(app);
    await open(p);
    await pick(p, "tableau.pdf", await makePdf(TABLE));
    await p.waitForFunction(() => (document.querySelector("#ref-text") as HTMLTextAreaElement).value.includes("Chaque décision"));
    await p.getByRole("button", { name: "Analyser le texte" }).click();
    await p.waitForSelector(".refit");
    const grp = async (title: string) => p.locator(`fieldset:has(legend:text-is("${title}")) textarea`).evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
    const objs = await p.locator("textarea[aria-label^='Texte retenu, Objectifs']").evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
    const crit = await p.locator("textarea[aria-label^='Texte retenu, Critères']").evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
    void grp;
    expect(objs).toEqual(["Préparer la réunion en identifiant les participants et en rédigeant l'ordre du jour de la séance", "Animer les échanges en reformulant les positions exprimées"]);
    expect(crit).toEqual(["L'ordre du jour est transmis aux participants quarante-huit heures avant la réunion", "Chaque décision est notée avec un responsable et une échéance précise"]);
  });

  it("le texte lu reste modifiable avant l'analyse, et l'ajout au projet fonctionne comme avec du texte collé", async () => {
    const p = await fresh(app);
    await open(p);
    const before = await p.locator("ul[role=tree] li").count();
    await pick(p, "fiche.pdf", await makePdf(FICHE));
    await p.waitForFunction(() => (document.querySelector("#ref-text") as HTMLTextAreaElement).value.includes("Animer"));
    await p.locator("#ref-text").fill("Compétences attestées :\nPiloter un atelier de groupe afin de réussir.");
    await p.getByRole("button", { name: "Analyser le texte" }).click();
    await p.getByRole("button", { name: "Voir ce qui sera ajouté" }).click();
    await p.getByRole("button", { name: "Ajouter au projet" }).click();
    await p.waitForSelector("text=Import terminé");
    expect(await p.locator("ul[role=tree] li").count()).toBe(before + 1); // le nœud « Référentiel : … » porte l'objectif
  });

  it("PDF sans texte (scan) ou fichier qui n'est pas un PDF : un message clair, rien n'est ajouté", async () => {
    const p = await fresh(app);
    await open(p);
    await pick(p, "scan.pdf", await makePdf('<div style="width:300px;height:300px;background:#ccc"></div>'));
    await p.waitForSelector(".refimp [role=alert]");
    expect(await msg(p).textContent()).toContain("ne contient pas de texte");
    await pick(p, "faux.pdf", Buffer.from("ceci n'est pas un pdf"));
    await p.waitForFunction(() => document.querySelector(".refimp [role=alert]")?.textContent?.includes("pas pu être lu"));
    expect(await p.locator("#ref-text").inputValue()).toBe("");
  });

  it("un fichier trop gros est refusé avant lecture", async () => {
    const p = await fresh(app);
    await open(p);
    await pick(p, "gros.pdf", Buffer.alloc(16 * 1024 * 1024, 0x20));
    await p.waitForSelector(".refimp [role=alert]");
    expect(await msg(p).textContent()).toContain("au-delà de 15 Mo");
  });

  it("la bibliothèque de lecture n'est chargée qu'au choix d'un fichier, pas à l'ouverture de l'import", async () => {
    const p = await fresh(app);
    const bodies: Promise<string>[] = [];
    p.on("response", (r) => { if (/\.(js|mjs)$/.test(new URL(r.url()).pathname)) bodies.push(r.text().catch(() => "")); });
    const hasPdfjs = async () => (await Promise.all(bodies)).some((t) => t.includes("InvalidPDFException"));
    await open(p);
    await p.waitForTimeout(500);
    expect(await hasPdfjs()).toBe(false);
    await pick(p, "fiche.pdf", await makePdf(FICHE));
    await p.waitForFunction(() => (document.querySelector("#ref-text") as HTMLTextAreaElement).value.length > 10);
    expect(await hasPdfjs()).toBe(true);
  });

  it("PDF dont les cellules sont découpées (comme un export Word) : lu d'après ses cellules, l'écran l'indique, le résultat est juste", async () => {
    const p = await fresh(app);
    await open(p);
    await pick(p, "referentiel-word.pdf", tightReferentiel());
    await p.waitForFunction(() => (document.querySelector("#ref-text") as HTMLTextAreaElement).value.includes("Evaluer les acquis"));
    expect(await p.locator(".refimp").textContent()).toContain("Tableaux lus d'après leurs cellules");
    await p.getByRole("button", { name: "Analyser le texte" }).click();
    await p.waitForSelector(".refit");
    const objs = await p.locator("textarea[aria-label^='Texte retenu, Objectifs']").evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
    expect(objs).toEqual(["Concevoir le deroule d'un atelier en fonction du public", "Animer un atelier en groupe", "Evaluer les acquis des participants en fin d'atelier"]);
    const crit = await p.locator("textarea[aria-label^='Texte retenu, Critères']").evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
    expect(crit).toHaveLength(5);
  });

  it("PDF sans cellules découpées (imprimé depuis un navigateur) : l'écran indique des colonnes déduites de la mise en page", async () => {
    const p = await fresh(app);
    await open(p);
    await pick(p, "tableau.pdf", await makePdf(TABLE));
    await p.waitForFunction(() => (document.querySelector("#ref-text") as HTMLTextAreaElement).value.includes("Chaque décision"));
    expect(await p.locator(".refimp").textContent()).toContain("colonnes déduites de la mise en page");
  });

  it("REAC du ministère en PDF : activités types dans la carte, compétences en objectifs, critères de performance rattachés à leur compétence jusque dans le projet", async () => {
    const pb = '<div style="page-break-after:always"></div>';
    const reac = `<h1>REAC fictif</h1><p>Liste des activités types et des compétences professionnelles</p>
<p>1. Animer des ateliers de formation</p><p>Concevoir le déroulé d'un atelier</p><p>Accueillir, orienter et accompagner les participants</p>
<p>Compétences transversales de l'emploi</p><p>Communiquer oralement</p><p>Niveau et/ou domaine d'activité</p>${pb}
<p>FICHE COMPÉTENCE PROFESSIONNELLE</p><p>N° 1</p><p>Concevoir le déroulé d'un atelier</p><p>Description de la compétence – processus de mise en œuvre</p><p>Construire le déroulé à partir de la commande.</p>
<p>Critères de performance</p><p>Les objectifs sont formulés avec un verbe observable</p><p>Le déroulé respecte la durée prévue</p>
<p>Savoirs, savoir-faire techniques, savoir-faire relationnels</p><p>Identifier les besoins des participants</p>${pb}
<p>FICHE COMPÉTENCE PROFESSIONNELLE</p><p>N° 2</p><p>Accueillir, orienter et accompagner les participants</p><p>Description de la compétence – processus de mise en œuvre</p><p>Accueillir le groupe.</p>
<p>Critères de performance</p><p>L'accueil est personnalisé</p><p>Savoir-faire techniques, savoirs</p><p>Orienter un participant</p>`;
    const p = await fresh(app);
    await open(p);
    await pick(p, "reac-fictif.pdf", await makePdf(reac));
    await p.waitForFunction(() => (document.querySelector("#ref-text") as HTMLTextAreaElement).value.includes("accueil est personnalisé"));
    await p.getByRole("button", { name: "Analyser le texte" }).click();
    await p.waitForSelector(".refit");
    const val = (k: string) => p.locator(`textarea[aria-label^='Texte retenu, ${k}']`).evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
    expect(await val("Compétences")).toEqual(["Animer des ateliers de formation", "Compétences transversales"]);
    expect(await val("Objectifs")).toEqual(["Concevoir le déroulé d'un atelier", "Accueillir, orienter et accompagner les participants", "Communiquer oralement"]);
    expect(await val("Critères")).toEqual(["Les objectifs sont formulés avec un verbe observable", "Le déroulé respecte la durée prévue", "L'accueil est personnalisé"]);
    expect(await p.locator(".refit", { hasText: "L'accueil est personnalisé" }).locator(".chip").textContent()).toContain("Compétence : Accueillir, orienter");
    await p.getByRole("button", { name: "Voir ce qui sera ajouté" }).click();
    expect(await p.locator(".refbody").textContent()).toContain("3 rattaché(s) à leur compétence");
    await p.getByRole("button", { name: "Ajouter au projet" }).click();
    await p.waitForSelector("text=Import terminé");
    await settled(p);
    const d = await savedData(p, projectId(p));
    const obj = d.entities.objectives.find((o: { label: string }) => o.label === "Concevoir le déroulé d'un atelier");
    const link = d.relations.assessmentLinks.find((l: { objectiveId: string }) => l.objectiveId === obj.id);
    expect(d.entities.criteria.filter((c: { assessmentId: string }) => c.assessmentId === link.assessmentId).map((c: { label: string }) => c.label)).toEqual(["Les objectifs sont formulés avec un verbe observable", "Le déroulé respecte la durée prévue"]);
  });
});
