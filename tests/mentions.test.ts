import { describe, expect, it } from "vitest";
import { allMentionsPresent, countOk, createProject, exportJson, fixtureToAtelier, importJson, programmeMentions, syllabusMentions, type ProjectData } from "../src/domain/index.ts";
import fixture from "../fixtures/T01_fixture.json" with { type: "json" };

const example = (): ProjectData => fixtureToAtelier(fixture as unknown as Record<string, unknown>);
const withOffer = (d: ProjectData, offer: NonNullable<ProjectData["project"]["offer"]>): ProjectData => ({ ...d, project: { ...d.project, offer: { ...(d.project.offer ?? {}), ...offer } } });
const state = (d: ProjectData, n: number, org = {}) => programmeMentions(d, org).find((m) => m.n === n)!.state;

describe("G2-22 mentions du programme et du syllabus", () => {
  it("dix-neuf mentions numérotées, chacune avec sa source ; un projet vide n'en a aucune de complète sauf rien d'inventé", () => {
    const m = programmeMentions(createProject({ title: "Vide" }));
    expect(m.map((x) => x.n)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    for (const x of m) expect(x.source.length).toBeGreaterThan(2);
    expect(countOk(m)).toBe(0);
    expect(allMentionsPresent(m)).toBe(false);
  });

  it("l'exemple T01 : objectifs, contenu, évaluation et durée viennent du projet ; les modalités restent à préciser (lieu inconnu)", () => {
    const d = example();
    expect(state(d, 2)).toBe("ok");   // objectifs
    expect(state(d, 13)).toBe("ok");  // contenu
    expect(state(d, 4)).toBe("ok");   // durée : toutes connues
    expect(state(d, 10)).toBe("missing");  // méthodes : les activités n'ont pas de format
    expect(state(d, 5)).toBe("missing"); // lieu et synchronisation inconnus : rien n'est supposé
    expect(state(d, 11)).toBe("partial"); // évaluation connue, sanction éventuelle non indiquée
    expect(state(d, 8)).toBe("missing"); // tarif
  });

  it("les textes saisis à la main complètent les données du projet, jamais l'inverse", () => {
    const base = createProject({ title: "Sans déroulé" });
    expect(state(base, 4)).toBe("missing");
    expect(state(withOffer(base, { durationText: "2 jours (14 h)" }), 4)).toBe("ok");
    expect(state(withOffer(base, { modalitiesText: "Présentiel, en groupe" }), 5)).toBe("ok");
    expect(state(withOffer(base, { methodsText: "Apports, mises en situation" }), 10)).toBe("ok");
  });

  it("prérequis : saisis, ou « aucun prérequis » explicite ; un champ vide ou des espaces ne comptent pas", () => {
    const base = createProject({ title: "P" });
    expect(state(withOffer(base, { prerequisites: "   " }), 1)).toBe("missing");
    expect(state(withOffer(base, { prerequisites: "Maîtriser le français écrit" }), 1)).toBe("ok");
    expect(state(withOffer(base, { noPrerequisites: true }), 1)).toBe("ok");
    expect(state(withOffer(base, { noPrerequisites: false }), 1)).toBe("missing");
  });

  it("reconnaissance : choix obligatoire ; certification RNCP ou RS exige les six éléments (libellé, code, certificateur, niveau, date, poursuites)", () => {
    const base = createProject({ title: "R" });
    expect(state(base, 3)).toBe("missing");
    expect(state(withOffer(base, { recognition: "none" }), 3)).toBe("ok");
    expect(state(withOffer(base, { recognition: "attestation" }), 3)).toBe("ok");
    const partial = withOffer(base, { recognition: "rncp", certification: { label: "Titre", code: "RNCP00000" } });
    expect(state(partial, 3)).toBe("partial");
    expect(programmeMentions(partial).find((m) => m.n === 3)!.field).toBe("offer.certification");
    const full = withOffer(base, { recognition: "rs", certification: { label: "Titre", code: "RS0000", certifier: "Certificateur", level: "Niveau 4", registeredOn: "2024-01-01", nextSteps: "Aucune poursuite d'études" } });
    expect(state(full, 3)).toBe("ok");
  });

  it("contacts, accessibilité et règlement intérieur viennent de l'organisme, saisis une seule fois pour tous les projets", () => {
    const d = createProject({ title: "O" });
    expect(state(d, 9)).toBe("missing"); expect(state(d, 12)).toBe("missing"); expect(state(d, 17)).toBe("missing");
    const org = { contact: "Relations stagiaires : 04 00 00 00 00", handicap: "Référent handicap", rules: "Lien du règlement" };
    expect(state(d, 9, org)).toBe("ok"); expect(state(d, 12, org)).toBe("ok"); expect(state(d, 17, org)).toBe("ok");
    expect(programmeMentions(d, org).find((m) => m.n === 9)!.field).toBe("org.contact");
  });

  it("toutes les mentions renseignées : « prêt à relire », jamais « conforme »", () => {
    const d = withOffer(example(), {
      prerequisites: "Aucun", methodsText: "Apports et simulations", recognition: "attestation", financing: "Plan de développement des compétences", price: "1 200 € HT", accessDelay: "15 jours", sanction: "Attestation",
      modalitiesText: "Présentiel, groupe", trainers: "A. Bernard, titre", schedule: "9 h à 11 h", groupSize: "6 à 12", results: "Satisfaction 4,6/5", updatedOn: "2026-12-01",
      refPedagogical: "A. Bernard", refAdministrative: "C. Martin",
    });
    const org = { contact: "c", handicap: "h", rules: "r" };
    expect(programmeMentions(d, org).filter((m) => m.state !== "ok")).toEqual([]);
    expect(allMentionsPresent(programmeMentions(d, org))).toBe(true);
    expect(allMentionsPresent(syllabusMentions(d, org))).toBe(true);
    expect(JSON.stringify(programmeMentions(d, org)).toLowerCase()).not.toContain("conforme");
  });

  it("syllabus : plan développé seulement partiel sans activités ; référents des deux côtés requis", () => {
    const d = withOffer(createProject({ title: "S" }), { refPedagogical: "A" });
    const s = syllabusMentions(d);
    expect(s.find((m) => m.n === 7)!.state).toBe("partial");
    expect(s.find((m) => m.n === 3)!.state).toBe("missing");
    expect(syllabusMentions(example()).find((m) => m.n === 3)!.state).toBe("ok");
  });

  it("l'offre fait le tour de l'export JSON (somme de contrôle) ; un fichier sans offre reste valide", async () => {
    const d = withOffer(example(), { price: "1 200 € HT", certification: { label: "Titre" }, recognition: "rncp" });
    const text = await exportJson(d);
    const back = await importJson(text);
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.data.project.offer).toEqual(d.project.offer);
    const noOffer = await importJson(await exportJson(example()));
    expect(noOffer.ok).toBe(true);
  });
});
