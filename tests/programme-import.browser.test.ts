import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { Document, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";
import { fresh, projectId, savedData, startApp, type App } from "./app-helpers.ts";
import { PROGRAMME_MODULES, PROGRAMME_REDIGE } from "./fixtures-programme/samples.ts";

let app: App;
beforeAll(async () => { app = await startApp(); }, 60000);
afterAll(async () => { await app?.close(); });

/** PDF fabriqué par Chromium à partir d'un HTML (programme inventé) : texte réel, tableau à bordures, comme un export de Word. */
const makePdf = async (body: string): Promise<Buffer> => {
  const p = await app.browser.newPage();
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>body{font:11pt Arial;margin:20mm}table{border-collapse:collapse;width:100%}td,th{border:1px solid #444;padding:5px;text-align:left;vertical-align:top}</style>${body}`);
  const buf = await p.pdf({ format: "A4" });
  await p.close();
  return buf;
};
const PDF_BODY = `<p>Programme de formation</p><h1>Conduire un entretien annuel</h1>
<p>Public : Managers et responsables d'équipe</p><p>Durée : 7 heures</p>
<p><b>Objectifs pédagogiques</b></p><ul><li>Préparer l'entretien avec le salarié</li><li>Conduire l'échange en posant des questions ouvertes</li></ul>
<p><b>Programme détaillé</b></p>
<table><tr><th>Séquence</th><th>Activité</th><th>Format</th><th>Durée</th></tr>
<tr><td>Séquence 1 : Préparer</td><td>Apport : le cadre de l'entretien annuel et ses enjeux pour le salarié</td><td>Apport théorique</td><td>1 h</td></tr>
<tr><td></td><td>Atelier : construire sa trame</td><td>Travail en groupe</td><td>1 h 30</td></tr>
<tr><td>Séquence 2 : Conduire</td><td>Jeux de rôle filmés</td><td>Mise en situation</td><td>3 h</td></tr></table>
<p>Tarif : 690 € HT</p>`;

/** Word fabriqué avec la bibliothèque docx : paragraphes, liste à puces (numérotation Word) et tableau. */
async function makeDocx(): Promise<Buffer> {
  const cell = (t: string) => new TableCell({ children: [new Paragraph(t)] });
  const row = (...c: string[]) => new TableRow({ children: c.map(cell) });
  const bullet = (t: string) => new Paragraph({ text: t, numbering: { reference: "puces", level: 0 } });
  const doc = new Document({
    numbering: { config: [{ reference: "puces", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•" }] }] },
    sections: [{ children: [
      new Paragraph({ children: [new TextRun({ text: "Gérer son temps et ses priorités", bold: true })] }),
      new Paragraph("Public : Tout salarié"),
      new Paragraph("Objectifs"),
      bullet("Hiérarchiser ses tâches selon l'urgence et l'importance"),
      bullet("Planifier sa semaine"),
      new Paragraph("Déroulé"),
      new Table({ rows: [row("Activité", "Format", "Durée"), row("Autodiagnostic", "Travail individuel", "20 min"), row("Matrice des priorités", "Atelier", "1 h")] }),
      new Paragraph("Modalités : Distanciel"),
    ] }],
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

const drop = (p: Page, name: string, buffer: Buffer, mimeType: string) => p.getByLabel("Programme ou syllabus (PDF, Word ou texte)").setInputFiles({ name, mimeType, buffer });
const review = (p: Page) => p.locator("section.pimp-review");
const activities = (p: Page) => review(p).locator("table.pplan tbody tr:not(.pseq) td:first-child").allTextContents();

describe("G2-32 créer un projet à partir d'un programme existant", () => {
  it("accueil : deux façons de commencer, côte à côte", async () => {
    const p = await fresh(app);
    const choices = p.locator(".composer .choices > .choice");
    expect(await choices.count()).toBe(2);
    expect(await choices.nth(0).locator("h3").textContent()).toBe("Partir de zéro");
    expect(await choices.nth(1).locator("h3").textContent()).toBe("J'ai déjà un programme ou un syllabus");
    const [a, b] = [await choices.nth(0).boundingBox(), await choices.nth(1).boundingBox()];
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
  });

  it("PDF : relecture sur une page, puis projet créé (référence) et encart « Votre projet est prêt »", async () => {
    const p = await fresh(app);
    await drop(p, "entretien-annuel.pdf", await makePdf(PDF_BODY), "application/pdf");
    await review(p).waitFor();
    expect(await p.locator("#h-pimp").evaluate((e) => e === document.activeElement)).toBe(true);
    expect(await p.locator(".composer .choices").count()).toBe(0); // la relecture prend toute la place
    expect(await p.locator("#pimp-title").inputValue()).toBe("Conduire un entretien annuel");
    expect(await activities(p)).toEqual(["Apport : le cadre de l'entretien annuel et ses enjeux pour le salarié", "Atelier : construire sa trame", "Jeux de rôle filmés"]);
    expect(await review(p).getByLabel("Format : Jeux de rôle filmés").inputValue()).toBe("situation");
    expect(await review(p).getByLabel("Durée en minutes : Atelier : construire sa trame").inputValue()).toBe("90");
    expect((await review(p).locator(".ptot").textContent())!.replace(/\s+/g, " ")).toContain("Durées trouvées : 5 h 30 · durée annoncée : 7 h 00");
    expect(await review(p).locator(".pnote").textContent()).toContain("L'atelier ne comble pas l'écart");
    // un ajustement avant de créer : le format de l'atelier
    await review(p).getByLabel("Format : Atelier : construire sa trame").selectOption("situation");
    await review(p).getByRole("button", { name: "Créer le projet" }).click();
    await p.waitForURL(/\/projet\/\?id=/);
    const ready = p.locator("section.ready");
    await ready.waitFor();
    expect(await ready.textContent()).toContain("« entretien-annuel.pdf »");
    expect(await ready.textContent()).toContain("2 objectifs, 2 séquences, 3 activités");
    const d = await savedData(p, projectId(p));
    expect(d.project.title).toBe("Conduire un entretien annuel");
    expect(d.project.audience).toBe("Managers et responsables d'équipe");
    expect(d.project.durationTargetMin).toBe(420);
    expect(d.project.offer.price).toBe("690 € HT");
    expect(d.entities.activities.map((a: { format: string }) => a.format)).toEqual(["apport", "situation", "situation"]);
    expect(d.project.internalNote).toContain("entretien-annuel.pdf");
    // la prochaine étape proposée : adapter pour un groupe, en un clic
    await ready.getByRole("button", { name: /Adapter pour un groupe/ }).click();
    await p.waitForSelector("#h-activites");
    await p.locator("dialog.vdlg[open]").waitFor();
    expect(await p.locator("dialog.vdlg[open]").getByLabel("Nom du groupe").inputValue()).toBe("Groupe 1");
    expect(await p.locator("section.ready").count()).toBe(0);
  });

  it("Word (.docx) : paragraphes, puces et tableau lus", async () => {
    const p = await fresh(app);
    await drop(p, "gestion-du-temps.docx", await makeDocx(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    await review(p).waitFor();
    expect(await p.locator("#pimp-title").inputValue()).toBe("Gérer son temps et ses priorités");
    expect(await review(p).locator(".pobjs .po-t").allTextContents()).toEqual(["Hiérarchiser ses tâches selon l'urgence et l'importance", "Planifier sa semaine"]);
    expect(await activities(p)).toEqual(["Autodiagnostic", "Matrice des priorités"]);
    expect(await review(p).getByLabel("Format : Matrice des priorités").inputValue()).toBe("groupe");
    expect(await review(p).getByLabel("Durée en minutes : Autodiagnostic").inputValue()).toBe("20");
  });

  it("texte collé : ce qui est décoché n'est pas repris ; proposition de reformulation ; répartition sur demande", async () => {
    const p = await fresh(app);
    await p.getByRole("button", { name: "ou coller le texte" }).click();
    await p.getByLabel("Texte du programme").fill(PROGRAMME_MODULES);
    await p.getByRole("button", { name: "Lire ce texte" }).click();
    await review(p).waitFor();
    expect(await review(p).locator(".pill.warn").textContent()).toContain("à vérifier");
    await review(p).locator(".pobjs li").nth(1).getByRole("button", { name: "Utiliser la proposition" }).click();
    expect(await review(p).locator(".pobjs .po-t").nth(1).textContent()).toBe("Expliquer les mécanismes du stress");
    await review(p).locator(".pobjs li").nth(0).locator("input[type=checkbox]").uncheck();
    await review(p).getByRole("button", { name: "Répartir 3 h 30 à parts égales" }).first().click();
    expect(await review(p).getByLabel("Durée en minutes : Définitions et chiffres clés").inputValue()).toBe("105");
    expect(await review(p).locator(".pbar [role=status]").textContent()).toBe("1 objectif et 4 activités seront repris.");
    await review(p).getByRole("button", { name: "Créer le projet" }).click();
    await p.waitForURL(/\/projet\/\?id=/);
    await p.locator("section.ready").waitFor();
    const d = await savedData(p, projectId(p));
    expect(d.entities.objectives.map((o: { label: string }) => o.label)).toEqual(["Expliquer les mécanismes du stress"]);
    expect(d.entities.activities.map((a: { durationMin: number | null }) => a.durationMin)).toEqual([105, 105, null, null]);
    expect(d.project.internalNote).toBeUndefined(); // pas de nom de document pour un texte collé
  });

  it("mentions : accessibilité reprise dans la fiche de la structure si elle est vide ; « Changer de document » revient au choix", async () => {
    const p = await fresh(app);
    await p.getByRole("button", { name: "ou coller le texte" }).click();
    await p.getByLabel("Texte du programme").fill(PROGRAMME_REDIGE);
    await p.getByRole("button", { name: "Lire ce texte" }).click();
    await review(p).waitFor();
    expect(await review(p).textContent()).toContain("Reprendre dans la fiche de votre structure");
    await review(p).getByRole("button", { name: "Changer de document" }).click();
    await p.locator(".composer .choices > .choice").nth(1).waitFor();
    expect(await p.locator(".composer .choices > .choice").count()).toBe(2);
    await p.getByRole("button", { name: "ou coller le texte" }).click();
    await p.getByLabel("Texte du programme").fill(PROGRAMME_REDIGE);
    await p.getByRole("button", { name: "Lire ce texte" }).click();
    await review(p).getByRole("button", { name: "Créer le projet" }).click();
    await p.waitForURL(/\/projet\/\?id=/);
    await p.locator("section.ready").waitFor();
    const org = await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/org/i.test(k)) return JSON.parse(localStorage.getItem(k)!); } return null; });
    expect(org?.handicap).toContain("accessible aux personnes en situation de handicap");
  });

  it("fichiers refusés avec un message clair ; rien n'est créé", async () => {
    const p = await fresh(app);
    await drop(p, "ancien.doc", Buffer.from("x"), "application/msword");
    expect(await p.locator(".pimp [role=alert]").textContent()).toContain("enregistrez-le en .docx");
    await drop(p, "faux.docx", Buffer.from("pas un zip"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    await p.locator(".pimp [role=alert]").filter({ hasNotText: ".doc)" }).waitFor();
    expect(await review(p).count()).toBe(0);
  });

  it("mobile 390 px : pas de défilement horizontal pendant la relecture", async () => {
    const p = await fresh(app, { width: 390, height: 844, touch: true });
    await p.getByRole("button", { name: "ou coller le texte" }).click();
    await p.getByLabel("Texte du programme").fill(PROGRAMME_REDIGE);
    await p.getByRole("button", { name: "Lire ce texte" }).click();
    await review(p).waitFor();
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
