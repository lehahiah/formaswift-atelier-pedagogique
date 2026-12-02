import { describe, expect, it } from "vitest";
import { createProject, fixtureToAtelier, validateProject, type ProjectData } from "../src/domain/index.ts";
import { extractReferentiel, importReferentiel, keepAll } from "../src/domain/referentiel.ts";
import fixture from "../fixtures/T01_fixture.json" with { type: "json" };

const SAMPLE = "Bloc de compétences 2 : Conduire une réunion d'équipe\nC2.1 Préparer la réunion\n- Identifier les participants et l'objectif de la réunion\n- Formuler un ordre du jour réaliste\nC2.2 Animer les échanges\n- Reformuler les positions exprimées\n- Synthétiser les décisions prises\n- Savoir gérer les tensions\nCritères d'évaluation : l'ordre du jour est transmis 48 h avant ; chaque décision est notée avec un responsable et une échéance ; les prises de parole sont réparties.";
const example = (): ProjectData => fixtureToAtelier(fixture as unknown as Record<string, unknown>);

describe("G2-27 extraction d'un référentiel collé", () => {
  const e = extractReferentiel(SAMPLE);

  it("repère la hiérarchie des compétences : bloc, puis C2.1 et C2.2 en dessous", () => {
    expect(e.competencies.map((c) => [c.depth, c.text])).toEqual([[1, "Conduire une réunion d'équipe"], [2, "Préparer la réunion"], [2, "Animer les échanges"]]);
    expect(e.competencies.map((c) => c.parent)).toEqual([null, 0, 0]);
  });

  it("repère les verbes d'action, leur marche de Bloom et la compétence dont ils dépendent", () => {
    expect(e.objectives.map((o) => o.text)).toEqual(["Identifier les participants et l'objectif de la réunion", "Formuler un ordre du jour réaliste", "Reformuler les positions exprimées", "Synthétiser les décisions prises", "Gérer les tensions"]);
    expect(e.objectives[0]!.level).toBe("Marche 1 · Se souvenir");
    expect(e.objectives[2]!.level).toContain("Comprendre");
    expect(e.objectives.map((o) => o.under)).toEqual([1, 1, 2, 2, 2]);
  });

  it("« Savoir + verbe » : « savoir » est retiré et signalé ; un verbe non observable est gardé et signalé", () => {
    const o = e.objectives[4]!;
    expect(o.text).toBe("Gérer les tensions"); expect(o.warn).toContain("savoir");
    const x = extractReferentiel("Compétence 1 Comprendre un texte\n- Comprendre les enjeux du métier\n- Rédiger une note");
    expect(x.objectives[0]!.warn).toContain("peu observable"); expect(x.objectives[1]!.warn).toBeUndefined();
  });

  it("découpe les critères d'une ligne « Critères : a ; b ; c » et ceux des puces qui suivent", () => {
    expect(e.criteria.map((c) => c.text)).toEqual(["L'ordre du jour est transmis 48 h avant", "Chaque décision est notée avec un responsable et une échéance", "Les prises de parole sont réparties"]);
    const y = extractReferentiel("Critères de réussite :\n- La note tient en une page\n- Les sources sont citées\nC1 Rédiger\n- Rédiger une note");
    expect(y.criteria.map((c) => c.text)).toEqual(["La note tient en une page", "Les sources sont citées"]);
    expect(y.objectives.map((o) => o.text)).toEqual(["Rédiger une note"]); // la compétence suivante ferme la liste des critères
  });

  it("chaque élément garde sa phrase d'origine (la source), sans doublon", () => {
    expect(e.objectives[1]!.source).toBe("Formuler un ordre du jour réaliste"); // sans la puce
    expect(e.criteria[0]!.source).toContain("l'ordre du jour est transmis 48 h avant");
    const d = extractReferentiel("- Rédiger une note\n- rédiger une note\n- Rédiger une note.");
    expect(d.objectives).toHaveLength(1);
  });

  it("texte sans structure ou vide : rien n'est inventé", () => {
    for (const t of ["", "   \n\n", "Une phrase quelconque sans verbe d'action en tête.\nUn autre paragraphe."]) {
      const x = extractReferentiel(t);
      expect([x.competencies.length, x.objectives.length, x.criteria.length]).toEqual([0, 0, 0]);
    }
  });

  it("aucun tiret cadratin produit, y compris pour une entrée qui en contient", () => {
    const x = extractReferentiel("Bloc 1 – Animer\n– Animer une réunion\nCritères : le temps est respecté");
    expect(x.competencies[0]!.text).toBe("Animer"); expect(x.objectives[0]!.text).toBe("Animer une réunion");
  });
});

describe("G2-27 fiche de certification (rubriques sans puces ni codes)", () => {
  const FICHE = `Objectifs et contexte de la certification :
La certification répond à un besoin du secteur. Concevoir un parcours demande du temps et de la méthode.

Compétences attestées :
Préparer un atelier à partir des attentes du commanditaire, en identifiant le public afin de adapter les contenus et de fixer les objectifs.

Animer une séquence en respectant le temps prévu afin de garder l'attention du groupe.

S’adapter à toute situation en adoptant une posture professionnelle afin de garantir un climat de confiance.

Modalités d'évaluation :
Une mise en situation de 2 h devant un jury. Rédiger un compte rendu n'est pas demandé.`;
  const e = extractReferentiel(FICHE);

  it("chaque paragraphe de « Compétences attestées » devient un objectif, sans la finalité (« afin de … »)", () => {
    expect(e.objectives.map((o) => o.text)).toEqual(["Préparer un atelier à partir des attentes du commanditaire, en identifiant le public", "Animer une séquence en respectant le temps prévu", "S’adapter à toute situation en adoptant une posture professionnelle"]);
    expect(e.objectives[0]!.source).toContain("afin de adapter");
  });

  it("un verbe absent de la liste de Bloom est signalé comme tel, jamais rejeté", () => {
    expect(e.objectives[2]!.level).toBe("Verbe absent de la liste de Bloom");
    expect(e.objectives[0]!.level).toBeTruthy();
  });

  it("la rubrique s'arrête à l'intitulé suivant : le contexte et les modalités d'évaluation ne donnent aucun objectif", () => {
    expect(e.objectives.some((o) => /Concevoir|Rédiger un compte rendu/.test(o.text))).toBe(false);
  });

  it("tableau lu colonne par colonne : en-tête « Compétences » puis ses lignes, en-tête « Critères d'évaluation » puis ses lignes", () => {
    const x = extractReferentiel("Compétences\n\nPréparer la réunion en amont\n\nAnimer les échanges\n\nCritères d'évaluation\n\nL'ordre du jour est transmis 48 h avant\n\nChaque décision est notée");
    expect(x.objectives.map((o) => o.text)).toEqual(["Préparer la réunion en amont", "Animer les échanges"]);
    expect(x.criteria.map((c) => c.text)).toEqual(["L'ordre du jour est transmis 48 h avant", "Chaque décision est notée"]);
  });

  it("sans compétence repérée, les objectifs sont rangés sous le nœud « Référentiel : nom » de la carte", () => {
    const r = importReferentiel(createProject({ title: "P" }), "Fiche fictive", keepAll(e), "d");
    if (!r.ok) throw new Error(r.reason);
    const root = r.data.entities.nodes.find((n) => n.label === "Référentiel : Fiche fictive")!;
    expect(root).toBeTruthy();
    expect(r.data.entities.objectives.every((o) => o.nodeIds.includes(root.id))).toBe(true);
  });
});

describe("G2-27 référentiel d'activités (activités, compétences, modalités, critères)", () => {
  const REAC = `RÉFÉRENTIEL D'ACTIVITÉS
Activité N° 1 : Animer des ateliers
A1.1 Préparation des ateliers
Activité N° 2 : Évaluer les acquis
A2.1 Construction des évaluations
RÉFÉRENTIEL DE COMPÉTENCES
C1.1 Concevoir le déroulé d'un atelier en fonction du public pour atteindre les objectifs fixés
C1.2 Animer un atelier en groupe afin de favoriser la participation
C2.1 Construire une grille d'évaluation
MODALITÉS D'ÉVALUATION
Mise en situation : atelier fictif
Le candidat devra, à partir d'un cas :
1. Proposer un déroulé
2. Rédiger une fiche d'animation
CRITÈRES D'ÉVALUATION
Le déroulé est cohérent avec les objectifs.
La participation de chacun est favorisée.`;
  const e = extractReferentiel(REAC);

  it("activités et sous-activités vont dans la carte, rattachées par leur numéro", () => {
    expect(e.competencies.map((c) => [c.depth, c.text])).toEqual([[1, "Animer des ateliers"], [2, "Préparation des ateliers"], [1, "Évaluer les acquis"], [2, "Construction des évaluations"]]);
    expect(e.competencies.map((c) => c.parent)).toEqual([null, 0, null, 2]);
  });

  it("les « C1.1 Verbe … » sont des objectifs rattachés à leur activité, avec la finalité écartée", () => {
    expect(e.objectives.map((o) => o.text)).toEqual(["Concevoir le déroulé d'un atelier en fonction du public pour atteindre les objectifs fixés", "Animer un atelier en groupe", "Construire une grille d'évaluation"]);
    expect(e.objectives.map((o) => o.under)).toEqual([0, 0, 2]);
  });

  it("la colonne des modalités d'évaluation (tâches du candidat) ne donne ni objectif ni critère", () => {
    expect(e.objectives.some((o) => /Proposer un déroulé|Rédiger une fiche/.test(o.text))).toBe(false);
    expect(e.criteria.map((c) => c.text)).toEqual(["Le déroulé est cohérent avec les objectifs", "La participation de chacun est favorisée"]);
  });

  it("sans activité dans le texte, les « C2.1 Titre » restent des compétences de la carte (comportement d'avant)", () => {
    const x = extractReferentiel("Bloc 2 : Conduire\nC2.1 Préparer la réunion\nC2.2 Animer les échanges");
    expect(x.competencies.map((c) => c.text)).toEqual(["Conduire", "Préparer la réunion", "Animer les échanges"]);
    expect(x.objectives).toEqual([]);
  });
});

describe("G2-27 variantes vues dans de vrais référentiels et fiches", () => {
  it("« Activité 1. » sans « N° », et un en-tête « RÉFÉENTIEL » mal orthographié, sont reconnus", () => {
    const x = extractReferentiel("RÉFÉENTIEL DE COMPÉTENCES\nActivité 1. Gestion administrative des ressources humaines.\nA1.1 Veille juridique\nC1.1 Mettre en œuvre une veille juridique afin d'anticiper les évolutions");
    expect(x.competencies.map((c) => [c.depth, c.text])).toEqual([[1, "Gestion administrative des ressources humaines"], [2, "Veille juridique"]]);
    expect(x.objectives.map((o) => [o.text, o.under])).toEqual([["Mettre en œuvre une veille juridique", 0]]);
  });

  it("« Mise en situation… le candidat devra : » ouvre les tâches d'évaluation, qui ne sont pas des objectifs", () => {
    const x = extractReferentiel("Activité 1. Animer\nC1.1 Animer un atelier\nMise en situation professionnelle :\nDans le cadre d'un atelier, le candidat devra :\n- Identifier la méthodologie d'enquête\n- Analyser les résultats\nCRITÈRES D'ÉVALUATION\nLa participation est favorisée.");
    expect(x.objectives.map((o) => o.text)).toEqual(["Animer un atelier"]);
    expect(x.criteria.map((c) => c.text)).toEqual(["La participation est favorisée"]);
  });

  it("une compétence qui annonce une liste (« en s'appuyant sur : ») est complétée par ses puces", () => {
    const x = extractReferentiel("Activité 1. Paie\nC1.5 Établir la paie, en s'appuyant sur :\n- le contrôle des éléments variables,\n- la réalisation des calculs\nC1.6 Effectuer les déclarations sociales");
    expect(x.objectives.map((o) => o.text)).toEqual(["Établir la paie, en s'appuyant sur : le contrôle des éléments variables,, la réalisation des calculs".replace(",,", ","), "Effectuer les déclarations sociales"]);
  });

  it("fiche RNCP : les blocs vont dans la carte, chaque compétence est rattachée à son bloc, sans doublon avec « Compétences attestées »", () => {
    const fiche = `Compétences attestées :
Analyser les besoins d'un projet de conception d'un produit sans code, en recueillant les exigences techniques
Concevoir une maquette du parcours utilisateur de la solution afin de valider les orientations
Modalités d'évaluation :
Mise en situation professionnelle - Livrables
Blocs de compétences
RNCP00000BC01 - Concevoir et piloter un projet
Modalités Liste de compétences d'évaluation
Analyser les besoins d'un projet de conception d'un produit sans code, en recueillant les exigences techniques Mise en situation
RNCP00000BC02 - Réaliser le développement
Modalités Liste de compétences d'évaluation
Concevoir une maquette du parcours utilisateur de la solution afin de valider les orientations`;
    const x = extractReferentiel(fiche);
    expect(x.competencies.map((c) => c.text)).toEqual(["Concevoir et piloter un projet", "Réaliser le développement"]); // « Blocs de compétences » seul n'est pas un bloc
    expect(x.objectives.map((o) => o.text)).toEqual(["Analyser les besoins d'un projet de conception d'un produit sans code, en recueillant les exigences techniques", "Concevoir une maquette du parcours utilisateur de la solution"]);
    expect(x.objectives.map((o) => o.under)).toEqual([0, 1]);
  });
});

describe("G2-27 REAC du ministère du Travail (activités types, fiches compétence, critères de performance)", () => {
  const REAC = `Sommaire
Fiche compétence professionnelle ........................................ 15
Glossaire du REAC ....................................................... 23
Tableau des activités
Ancien TP Activités :
- Animer des ateliers de formation
Liste des activités types et des compétences professionnelles
1. Animer des ateliers de formation
Concevoir le déroulé d'un atelier
Accueillir, orienter et accompagner les participants
2. Évaluer les acquis
Construire une grille d'évaluation
Compétences transversales de l'emploi
Communiquer oralement
Niveau et/ou domaine d'activité
Niveau 5
FICHE ACTIVITÉ TYPE N° 1
Animer des ateliers de formation
Définition, description de l'activité type et conditions d'exercice
Le formateur anime des ateliers.
Liste des compétences professionnelles de l'activité type
Concevoir le déroulé d'un atelier
FICHE COMPÉTENCE PROFESSIONNELLE
N° 1
Concevoir le déroulé d'un atelier
Description de la compétence – processus de mise en œuvre
A partir de la commande, construire le déroulé.
Contexte(s) professionnel(s) de mise en œuvre
En salle de formation.
Critères de performance
Les objectifs sont formulés avec un verbe observable
Le déroulé respecte la durée prévue. Les méthodes sont variées.
Savoirs, savoir-faire techniques, savoir-faire relationnels, savoir-faire organisationnels
Identifier les besoins des participants
Connaissance des méthodes actives
FICHE COMPÉTENCE PROFESSIONNELLE
N° 2
Accueillir, orienter et accompagner les participants
Description de la compétence – processus de mise en œuvre
Accueillir le groupe.
Critères de performance
L'accueil est personnalisé
Savoir-faire techniques, savoirs
Orienter un participant
FICHE COMPÉTENCE PROFESSIONNELLE
N° 3
Construire une grille d'évaluation
Description de la compétence – processus de mise en œuvre
Construire la grille.
Critères de performance
La grille couvre chaque objectif
Les objectifs sont formulés avec un verbe observable
FICHE DES COMPÉTENCES TRANSVERSALES DE L'EMPLOI TYPE
Communiquer oralement
Description de la compétence – processus de mise en œuvre
Communiquer avec le groupe.
Critères de performance
Les consignes sont comprises
Glossaire du REAC
Critère de performance
Un critère de performance sert à porter un jugement.`;
  const e = extractReferentiel(REAC);

  it("la carte reçoit les activités types et un nœud « Compétences transversales »", () => {
    expect(e.competencies.map((c) => [c.depth, c.text])).toEqual([[1, "Animer des ateliers de formation"], [1, "Évaluer les acquis"], [1, "Compétences transversales"]]);
  });

  it("les compétences professionnelles et transversales sont des objectifs rattachés à leur activité type ; ni le tableau « Ancien TP », ni les savoir-faire ne donnent d'objectif", () => {
    expect(e.objectives.map((o) => [o.text, e.competencies[o.under!]!.text])).toEqual([
      ["Concevoir le déroulé d'un atelier", "Animer des ateliers de formation"],
      ["Accueillir, orienter et accompagner les participants", "Animer des ateliers de formation"],
      ["Construire une grille d'évaluation", "Évaluer les acquis"],
      ["Communiquer oralement", "Compétences transversales"],
    ]);
  });

  it("les critères de performance sont rattachés à leur compétence, une phrase par critère ; le glossaire est ignoré", () => {
    const of = (i: number) => e.criteria.filter((c) => c.of === i).map((c) => c.text);
    expect(of(0)).toEqual(["Les objectifs sont formulés avec un verbe observable", "Le déroulé respecte la durée prévue", "Les méthodes sont variées"]);
    expect(of(1)).toEqual(["L'accueil est personnalisé"]);
    expect(of(2)).toEqual(["La grille couvre chaque objectif", "Les objectifs sont formulés avec un verbe observable"]); // le même critère peut servir deux compétences
    expect(of(3)).toEqual(["Les consignes sont comprises"]);
    expect(e.criteria.some((c) => /jugement|Critère de performance/.test(c.text))).toBe(false);
  });

  it("à l'ajout au projet, chaque compétence reçoit sa propre évaluation, reliée à son objectif, avec ses critères", () => {
    const r = importReferentiel(createProject({ title: "P" }), "REAC fictif", keepAll(e), "d");
    if (!r.ok) throw new Error(r.reason);
    const obj = r.data.entities.objectives.find((o) => o.label === "Construire une grille d'évaluation")!;
    const links = r.data.relations.assessmentLinks.filter((l) => l.objectiveId === obj.id);
    expect(links).toHaveLength(1);
    const crit = r.data.entities.criteria.filter((c) => c.assessmentId === links[0]!.assessmentId).map((c) => c.label);
    expect(crit).toEqual(["La grille couvre chaque objectif", "Les objectifs sont formulés avec un verbe observable"]);
    expect(r.data.entities.assessments.length).toBe(4);
    expect(validateProject(r.data).errors).toEqual([]);
  });

  it("dans un référentiel Word, un critère de deux phrases n'est pas coupé (pas de fiche compétence)", () => {
    const x = extractReferentiel("CRITÈRES D'ÉVALUATION\nLes obligations légales sont respectées. Le cas échéant les erreurs sont identifiées.");
    expect(x.criteria.map((c) => c.text)).toEqual(["Les obligations légales sont respectées. Le cas échéant les erreurs sont identifiées"]);
  });
});

describe("G2-27 ajout au projet", () => {
  const sel = () => keepAll(extractReferentiel(SAMPLE));

  it("ajoute sans rien supprimer ni modifier : tout l'existant est conservé, le projet d'origine n'est pas touché", () => {
    const d = example(); const before = JSON.stringify(d);
    const r = importReferentiel(d, "Référentiel fictif", sel(), "1 décembre 2026");
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(JSON.stringify(d)).toBe(before);
    for (const k of ["nodes", "objectives", "criteria", "assessments", "activities"] as const) for (const x of d.entities[k]) expect(r.data.entities[k].some((y) => y.id === x.id), `${k} ${x.id}`).toBe(true);
    expect(r.counts).toEqual({ competencies: 3, objectives: 5, criteria: 3 });
  });

  it("la carte reçoit un nœud « Référentiel : nom » avec la hiérarchie, les objectifs sont reliés à leur compétence", () => {
    const d = example(); const r = importReferentiel(d, "Référentiel fictif", sel(), "1 décembre 2026");
    if (!r.ok) throw new Error(r.reason);
    const label = (id: string) => r.data.entities.nodes.find((n) => n.id === id)!.label;
    const root = r.data.entities.nodes.find((n) => n.label === "Référentiel : Référentiel fictif")!;
    const rels = r.data.relations.nodeRelations;
    const kids = (id: string) => rels.filter((x) => x.sourceId === id).map((x) => label(x.targetId));
    expect(kids(root.id)).toEqual(["Conduire une réunion d'équipe"]);
    const bloc = r.data.entities.nodes.find((n) => n.label === "Conduire une réunion d'équipe")!;
    expect(kids(bloc.id)).toEqual(["Préparer la réunion", "Animer les échanges"]);
    const obj = r.data.entities.objectives.find((o) => o.label === "Reformuler les positions exprimées")!;
    expect(obj.nodeIds.map(label)).toEqual(["Animer les échanges"]);
  });

  it("les critères vont dans une évaluation sans activité, à rattacher ensuite ; la source est en une ligne de la note interne", () => {
    const d = example(); const r = importReferentiel(d, "Référentiel fictif", sel(), "1 décembre 2026");
    if (!r.ok) throw new Error(r.reason);
    const e = r.data.entities.assessments.find((a) => !d.entities.assessments.some((x) => x.id === a.id))!;
    expect(e.activityIds).toEqual([]);
    expect(r.data.entities.criteria.filter((c) => c.assessmentId === e.id)).toHaveLength(3);
    expect(r.data.project.internalNote).toContain("Importé du référentiel « Référentiel fictif » le 1 décembre 2026 : 3 compétence(s), 5 objectif(s), 3 critère(s).");
    expect(r.data.project.internalNote).toContain("Note fictive"); // la note existante est conservée
  });

  it("le texte collé n'est conservé nulle part dans le projet", () => {
    const r = importReferentiel(example(), "Référentiel fictif", sel(), "1 décembre 2026");
    if (!r.ok) throw new Error(r.reason);
    expect(JSON.stringify(r.data)).not.toContain("Bloc de compétences 2");
    expect(JSON.stringify(r.data)).not.toContain("C2.1 Préparer");
  });

  it("une compétence décochée : ses enfants remontent au plus proche parent retenu, ses objectifs aussi", () => {
    const s = sel(); s.competencies[0]!.keep = false; s.competencies[2]!.keep = false;
    const r = importReferentiel(createProject({ title: "P" }), "Réf", s, "d");
    if (!r.ok) throw new Error(r.reason);
    const label = (id: string) => r.data.entities.nodes.find((n) => n.id === id)!.label;
    const root = r.data.entities.nodes.find((n) => n.label === "Référentiel : Réf")!;
    expect(r.data.relations.nodeRelations.filter((x) => x.sourceId === root.id).map((x) => label(x.targetId))).toEqual(["Préparer la réunion"]);
    expect(r.data.entities.objectives.find((o) => o.label === "Reformuler les positions exprimées")!.nodeIds.map(label)).toEqual(["Référentiel : Réf"]);
  });

  it("trois niveaux, niveau du milieu décoché : l'enfant remonte au grand-parent retenu, pas à la racine", () => {
    const s = keepAll(extractReferentiel("Bloc 1 : Alpha\nC1.1 Bêta\nC1.1.1 Gamma\n- Rédiger une note"));
    expect(s.competencies.map((c) => c.depth)).toEqual([1, 2, 3]);
    s.competencies[1]!.keep = false;
    const r = importReferentiel(createProject({ title: "P" }), "Réf", s, "d");
    if (!r.ok) throw new Error(r.reason);
    const label = (id: string) => r.data.entities.nodes.find((n) => n.id === id)!.label;
    const alpha = r.data.entities.nodes.find((n) => n.label === "Alpha")!;
    expect(r.data.relations.nodeRelations.filter((x) => x.sourceId === alpha.id).map((x) => label(x.targetId))).toEqual(["Gamma"]);
    expect(r.data.entities.objectives[0]!.nodeIds.map(label)).toEqual(["Gamma"]);
  });

  it("refuse un nom vide ou une sélection vide, sans rien modifier", () => {
    expect(importReferentiel(example(), "  ", sel(), "d").ok).toBe(false);
    const s = sel(); for (const k of ["competencies", "objectives", "criteria"] as const) s[k].forEach((x) => { x.keep = false; });
    const r = importReferentiel(example(), "Réf", s, "d"); expect(r.ok).toBe(false);
  });

  it("le texte corrigé par la personne est celui qui est ajouté ; le projet reste valide", () => {
    const s = sel(); s.objectives[0]!.text = "Lister les participants";
    const r = importReferentiel(example(), "Réf", s, "d");
    if (!r.ok) throw new Error(r.reason);
    expect(r.data.entities.objectives.some((o) => o.label === "Lister les participants")).toBe(true);
    expect(validateProject(r.data).errors).toEqual([]);
  });
});
