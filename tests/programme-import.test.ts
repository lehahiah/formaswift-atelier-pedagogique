import { describe, expect, it } from "vitest";
import { draftToProject, draftTotals, extractProgramme, guessFormat, parseDuration, spreadSequence } from "../src/domain/programmeImport.ts";
import { docxXmlText } from "../src/domain/docxtext.ts";
import { pdfRowsText } from "../src/domain/pdfrows.ts";
import { validateProject } from "../src/domain/validate.ts";
import { PLAQUETTE_CAPITALES, PROGRAMME_MODULES, PROGRAMME_REDIGE, SYLLABUS_TABLEAU } from "./fixtures-programme/samples.ts";

let n = 0;
const ids = (p: string) => `${p}${++n}`;
const all = (k: number) => Array.from({ length: k }, () => true);

describe("G2-32 lecture des durées et des formats", () => {
  it("lit les écritures courantes d'une durée, sans jamais convertir des jours", () => {
    expect(parseDuration("1 h 30")).toBe(90);
    expect(parseDuration("1h30")).toBe(90);
    expect(parseDuration("2 heures")).toBe(120);
    expect(parseDuration("3,5 h")).toBe(210);
    expect(parseDuration("45 min")).toBe(45);
    expect(parseDuration("45'")).toBe(45);
    expect(parseDuration("2 jours")).toBeNull();
    expect(parseDuration("Synthèse")).toBeNull();
  });
  it("propose un format d'après le premier mot reconnu, rien si aucun mot ne le désigne", () => {
    expect(guessFormat("Apport : les types de réunion")?.format).toBe("apport");
    expect(guessFormat("Atelier : construire un ordre du jour")?.format).toBe("groupe");
    expect(guessFormat("Jeu de rôle : le participant qui monopolise")?.format).toBe("situation");
    expect(guessFormat("QCM final")?.format).toBe("individuel");
    expect(guessFormat("Bilan de la formation")).toBeNull();
  });
});

describe("G2-32 extraction d'un programme rédigé", () => {
  const d = extractProgramme(PROGRAMME_REDIGE);
  it("reprend le titre, le public, les objectifs et repère les verbes peu observables", () => {
    expect(d.title).toBe("Animer une réunion d'équipe efficace");
    expect(d.audience).toBe("Managers de proximité, chefs d'équipe");
    expect(d.noPrerequisites).toBe(true);
    expect(d.objectives.map((o) => o.label)).toEqual([
      "Préparer une réunion avec un ordre du jour et des objectifs clairs",
      "Animer les échanges en distribuant la parole",
      "Connaître les différents types de réunion",
      "Gérer les situations difficiles en réunion",
      "Rédiger un compte rendu avec les décisions et les actions à mener",
    ]);
    const vague = d.objectives[2]!;
    expect(vague.warn).toBeTruthy();
    expect(vague.suggestion).toBe("Identifier les différents types de réunion");
    expect(d.objectives[4]!.level).toMatchObject({ level: 3 }); // « Rédiger » ; un verbe absent de la liste de Bloom ne reçoit pas de niveau
    expect(d.objectives[0]!.level).toBeUndefined();
  });
  it("garde ensemble activité, format et durée ; l'écart à la durée annoncée est montré, pas comblé", () => {
    expect(d.sequences.map((s) => s.title)).toEqual(["Jour 1 matin : Préparer", "Jour 1 après-midi : Animer", "Jour 2 matin : Situations difficiles", "Jour 2 après-midi : Après la réunion"]);
    const a = d.sequences[0]!.activities;
    expect(a[1]).toMatchObject({ title: "Apport : les types de réunion", durationMin: 45, format: "apport" });
    expect(a[2]).toMatchObject({ durationMin: 90, format: "groupe" });
    expect(d.sequences[3]!.activities.at(-1)).toMatchObject({ title: "Bilan de la formation", durationMin: null, format: null });
    expect(draftTotals(d)).toEqual({ activities: 10, found: 705, missing: 1, announced: 840 });
  });
  it("range les mentions : fiche du programme d'un côté, fiche de la structure de l'autre", () => {
    expect(d.offer.price).toBe("1 200 € HT par personne");
    expect(d.offer.accessDelay).toBe("2 semaines");
    expect(d.offer.groupSize).toBe("4 à 10 personnes");
    expect(d.offer.sanction).toBe("Attestation de fin de formation");
    expect(d.org.handicap).toContain("accessible aux personnes en situation de handicap");
    expect(d.updatedOn).toBe("2026-10-15");
  });
});

describe("G2-32 syllabus en tableau et programme par modules", () => {
  it("lit un tableau Séquence / Activité / Format / Durée, cellules séparées par une tabulation", () => {
    const d = extractProgramme(SYLLABUS_TABLEAU);
    expect(d.title).toBe("Accueillir un public en situation de handicap");
    expect(d.audience).toBe("Agents d'accueil");
    expect(d.objectives).toHaveLength(2);
    expect(d.sequences.map((s) => s.activities.length)).toEqual([3, 2]);
    expect(d.sequences[0]!.activities[0]).toMatchObject({ title: "Quiz d'entrée", durationMin: 15, format: "individuel" });
    expect(d.sequences[1]!.activities[0]).toMatchObject({ title: "Jeux de rôle à l'accueil", durationMin: 120, format: "situation" });
    expect(draftTotals(d)).toMatchObject({ found: 240, missing: 1, announced: 420 });
    expect(d.offer.evaluationText).toContain("grille d'observation");
  });
  it("module sans durée par activité : la répartition à parts égales n'a lieu que sur demande", () => {
    const d = extractProgramme(PROGRAMME_MODULES);
    expect(d.objectives.every((o) => o.warn && o.suggestion)).toBe(true);
    expect(d.objectives[0]!.suggestion).toBe("Identifier les enjeux liés aux risques psychosociaux");
    const m1 = d.sequences[0]!;
    expect(m1.announcedMin).toBe(210);
    expect(m1.activities.every((a) => a.durationMin === null)).toBe(true);
    const spread = spreadSequence(m1);
    expect(spread.activities.map((a) => a.durationMin)).toEqual([105, 105]);
    expect(m1.activities[0]!.durationMin).toBeNull(); // le brouillon d'origine n'est pas modifié
    expect(spreadSequence({ title: "x", announcedMin: 100, activities: [{ title: "a", durationMin: 40, format: null }, { title: "b", durationMin: null, format: null }, { title: "c", durationMin: null, format: null }] }).activities.map((a) => a.durationMin)).toEqual([40, 30, 30]);
    expect(d.offer.price).toBe("nous consulter");
  });
  it("un texte sans programme reconnaissable ne fabrique rien", () => {
    const d = extractProgramme("Bonjour,\nVoici le document demandé.\nCordialement");
    expect(d.objectives).toHaveLength(0);
    expect(d.sequences).toHaveLength(0);
  });
});

describe("G2-32 création du projet (version de référence)", () => {
  it("donne un projet valide ; ce qui est décoché n'est pas repris", () => {
    const d = extractProgramme(PROGRAMME_REDIGE);
    const p = draftToProject(d, { objectives: [true, true, false, true, true], sequences: [true, true, true, false], offer: true, source: "programme.pdf", date: "03/12/2026" }, ids);
    expect(validateProject(p).ok).toBe(true);
    expect(p.project.title).toBe("Animer une réunion d'équipe efficace");
    expect(p.entities.objectives.map((o) => o.label)).not.toContain("Connaître les différents types de réunion");
    expect(p.entities.objectives).toHaveLength(4);
    expect(p.entities.sequences).toHaveLength(3);
    expect(p.entities.activities).toHaveLength(7);
    const atelier = p.entities.activities.find((a) => a.title === "Atelier : construire un ordre du jour")!;
    expect(atelier).toMatchObject({ durationMin: 90, format: "groupe" });
    expect(p.project.durationTargetMin).toBe(840);
    expect(p.project.offer).toMatchObject({ noPrerequisites: true, price: "1 200 € HT par personne", updatedOn: "2026-10-15" });
    expect(p.project.internalNote).toContain("« programme.pdf »");
    expect(p.entities.variants).toHaveLength(1); // une seule version : la référence
  });
  it("sans les mentions : la fiche du programme reste vide", () => {
    const d = extractProgramme(SYLLABUS_TABLEAU);
    const p = draftToProject(d, { objectives: all(2), sequences: all(2), offer: false }, ids);
    expect(validateProject(p).ok).toBe(true);
    expect(p.project.offer).toBeUndefined();
    expect(p.project.internalNote).toBeUndefined();
  });
});

describe("G2-32 lecture d'un Word et d'un PDF en lignes", () => {
  it("Word : un paragraphe par ligne, une rangée de tableau par ligne, puces et entités", () => {
    const P = (t: string, num = false) => `<w:p>${num ? "<w:pPr><w:numPr><w:ilvl w:val=\"0\"/></w:numPr></w:pPr>" : ""}<w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
    const cell = (...ps: string[]) => `<w:tc><w:tcPr/>${ps.map((t) => P(t)).join("")}</w:tc>`;
    const xml = `<w:document><w:body>${P("Objectifs")}${P("Identifier l&apos;ordre du jour", true)}<w:tbl><w:tr>${cell("Activité")}${cell("Durée")}</w:tr><w:tr>${cell("Atelier :", "rédiger")}${cell("1 h 30")}</w:tr></w:tbl>${P("Tarif : 900 &#8364;")}</w:body></w:document>`;
    expect(docxXmlText(xml)).toBe("Objectifs\n- Identifier l'ordre du jour\nActivité\tDurée\nAtelier : rédiger\t1 h 30\nTarif : 900 €");
  });
  it("PDF : les cellules d'une rangée sur une ligne (rectangles de découpe ou écarts), en-têtes répétés retirés", () => {
    const it = (str: string, x: number, y: number, w = str.length * 5) => ({ str, x, y, w, h: 10 });
    const withBoxes = { width: 600, height: 800, boxes: [{ x0: 40, y0: 100, x1: 300, y1: 140 }, { x0: 300, y0: 100, x1: 400, y1: 140 }], items: [it("Atelier : construire", 45, 115), it("un ordre du jour", 45, 128), it("1 h 30", 305, 115), it("Programme détaillé", 40, 80)] };
    expect(pdfRowsText([withBoxes])).toBe("Programme détaillé\nAtelier : construire un ordre du jour\t1 h 30");
    const gaps = { width: 600, height: 800, items: [it("Apport", 40, 100), it("45 min", 300, 100), it("Tarif : 900 €", 40, 120)] };
    expect(pdfRowsText([gaps])).toBe("Apport\t45 min\nTarif : 900 €");
    const page = (k: number) => ({ width: 600, height: 800, items: [it("FormaSwift, programme", 40, 20), it(`Ligne ${k}`, 40, 100), it(`Page ${k}`, 40, 780)] });
    expect(pdfRowsText([page(1), page(2), page(3)])).toBe("Ligne 1\nLigne 2\nLigne 3");
    // tableau sans rectangles : une cellule qui passe à la ligne (petit écart) est recollée à sa rangée, colonne par colonne
    const wrapped = { width: 600, height: 800, items: [
      it("Activité", 40, 100), it("Format", 300, 100), it("Durée", 450, 100),
      it("Apport : le cadre", 40, 124), it("Apport", 300, 124), it("1 h", 450, 124),
      it("et ses enjeux", 40, 136), it("théorique", 300, 136),
      it("Atelier : trame", 150, 160), it("Travail en groupe", 300, 160), it("1 h 30", 450, 160),
    ] };
    expect(pdfRowsText([wrapped])).toBe("Activité\tFormat\tDurée\nApport : le cadre et ses enjeux\tApport théorique\t1 h\nAtelier : trame\tTravail en groupe\t1 h 30");
    // écarts tous semblables : rien n'est recollé
    const even = { width: 600, height: 800, items: [it("A", 40, 100), it("1 h", 300, 100), it("B", 40, 120), it("2 h", 300, 120), it("C", 40, 140), it("3 h", 300, 140)] };
    expect(pdfRowsText([even])).toBe("A\t1 h\nB\t2 h\nC\t3 h");
    // dans le corps de la page, des lignes qui ne diffèrent que par un chiffre ne sont pas des en-têtes
    const body = (k: number) => ({ width: 600, height: 800, items: [it(`Séquence ${k} : Pratiquer`, 40, 300)] });
    expect(pdfRowsText([body(1), body(2), body(3)])).toBe("Séquence 1 : Pratiquer\nSéquence 2 : Pratiquer\nSéquence 3 : Pratiquer");
  });
});

describe("G2-32 plaquettes réelles : leçons des essais du 03/12 (documents inventés sur le même modèle)", () => {
  const d = extractProgramme(PLAQUETTE_CAPITALES);
  it("rubriques en capitales, puces « ● » et « › », rubriques inconnues qui ferment la précédente", () => {
    expect(d.title).toBe("GESTION DES CONFLITS");
    expect(d.audience).toBe("Cette formation s'adresse aux managers et aux responsables d'équipe qui souhaitent prévenir et traiter les tensions.");
    expect(d.objectives.map((o) => o.label)).toEqual(["Repérer les signes d'un conflit naissant", "Conduire un entretien de médiation entre deux collaborateurs"]);
    expect(d.offer.trainers).toBe("Anne Exemple : formatrice en communication.");
    expect(d.noPrerequisites).toBe(true);
  });
  it("une fin de phrase (« formateurs. ») n'est pas une rubrique ; un sous-titre « … : » reste dans le texte de la rubrique", () => {
    expect(d.offer.methodsText).toContain("échanges avec les formateurs.");
    expect(d.offer.methodsText).toContain("Utilisation des supports suivants :\n- Vidéoprojecteur");
  });
  it("intitulé sur deux lignes, plan détaillé préféré au résumé, parties en lignes sans puce, horaires ignorés", () => {
    expect(d.offer.evaluationText).toBe("- Mises en situation observées");
    expect(d.sequences.map((x) => x.title)).toEqual(["Comprendre le conflit, ses causes et ses étapes", "Agir en médiateur"]);
    expect(d.sequences.map((x) => x.activities.map((a) => a.title))).toEqual([["Identifier les sources de tension", "Distinguer faits, opinions et sentiments"], ["Préparer l'entretien de médiation", "Évaluation finale : jeu de rôle filmé"]]);
    expect(draftTotals(d).found).toBe(0); // « 8h30-12h30 » et « 2 modules de 7 heures » ne sont pas des durées d'activité
    expect(d.offer.price).toBe("1 500 €");
    expect(d.org.handicap).toBe("contactez notre référente.");
  });
  it("horaires : jamais pris pour des durées", () => {
    expect(parseDuration("8h30-12h30")).toBeNull();
    expect(parseDuration("de 9h00 à 17h00")).toBeNull();
    expect(parseDuration("8H30/12H30")).toBeNull();
    expect(parseDuration("Atelier (1 h 30)")).toBe(90);
  });
  it("PDF sur deux colonnes : la colonne de gauche est lue en entier avant celle de droite ; un tableau n'est pas pris pour des colonnes", () => {
    const it = (str: string, x: number, y: number, w = str.length * 4.5) => ({ str, x, y, w, h: 10 });
    const items = [it("FORMATION D'EXEMPLE", 40, 60)];
    for (let k = 0; k < 10; k++) { items.push(it(`Contenu du programme ${k + 1}`, 40, 100 + k * 14)); items.push(it(`Information pratique ${k + 1}`, 340, 100 + k * 14)); }
    const out = pdfRowsText([{ width: 595, height: 842, items }]).split("\n");
    expect(out[0]).toBe("FORMATION D'EXEMPLE");
    expect(out.slice(1, 11)).toEqual(Array.from({ length: 10 }, (_, k) => `Contenu du programme ${k + 1}`));
    expect(out.slice(11)).toEqual(Array.from({ length: 10 }, (_, k) => `Information pratique ${k + 1}`));
    const table: ReturnType<typeof it>[] = [];
    for (let k = 0; k < 10; k++) { table.push(it(`Activité ${k + 1}`, 40, 100 + k * 14)); table.push(it(`${k + 1} h`, 340, 100 + k * 14)); }
    expect(pdfRowsText([{ width: 595, height: 842, items: table }]).split("\n")[0]).toBe("Activité 1\t1 h");
  });
});
