import { describe, expect, it } from "vitest";
import { EnvelopeSchema, ProjectDataSchema, buildEnvelope } from "../../src/domain/index.ts";
import { t01 } from "../helpers.ts";

/** Verdicts attendus du schéma de production (zod/mini). L'ancien test d'équivalence avec Zod complet a été retiré avec `schema-full.ts` (DEC-G2-010). */
const parse = (v: unknown) => ProjectDataSchema.safeParse(v);

describe("schéma atelier-0.2 (zod/mini) : verdicts et messages", () => {
  it("accepte T01 normalisé et l'enveloppe d'export (somme de contrôle comprise)", async () => {
    expect(parse(t01()).success).toBe(true);
    const env = await buildEnvelope(t01(), "g1-spike", new Date("2026-11-30T12:00:00Z"));
    expect(EnvelopeSchema.safeParse(env).success).toBe(true);
  });

  // [libellé, modification, valide ?, message attendu si refusé]
  const cases: [string, (d: any) => void, boolean, string?][] = [
    ["identifiant vide", (d) => (d.entities.activities[0].id = ""), false, "identifiant vide"],
    ["durée négative", (d) => (d.entities.activities[0].durationMin = -1), false],
    ["durée fractionnaire", (d) => (d.entities.activities[0].durationMin = 1.5), false, "entier attendu"],
    ["durée absente (undefined)", (d) => delete d.entities.activities[0].durationMin, false],
    ["durée null (inconnue)", (d) => (d.entities.activities[0].durationMin = null), true],
    ["type de relation inconnu", (d) => (d.relations.nodeRelations[0].type = "inconnu"), false, "Option invalide"],
    ["tableau remplacé par une chaîne", (d) => (d.entities.nodes = "x"), false],
    ["titre de projet manquant", (d) => delete d.project.title, false, "chaîne de caractères attendu"],
    ["titre de projet vide", (d) => (d.project.title = ""), false],
    ["objectiveIds non tableau", (d) => (d.entities.grains[0].objectiveIds = "o1"), false],
    ["activityIds vide (évaluation autonome)", (d) => (d.entities.assessments[0].activityIds = []), true],
    ["activityIds numérique", (d) => (d.entities.assessments[0].activityIds = 3), false],
    ["aucune variante", (d) => (d.entities.variants = []), false, "au moins une variante"],
    ["type de nœud valide", (d) => (d.entities.nodes[0].type = "competence"), true],
    ["type de nœud invalide", (d) => (d.entities.nodes[0].type = "autre"), false],
    ["durée cible null", (d) => (d.project.durationTargetMin = null), true],
    ["lieu d'activité inconnu", (d) => (d.entities.activities[0].location = "ailleurs"), false],
    ["situation AFEST", (d) => (d.entities.activities[0].situation = "afest"), true],
    ["effectif d'intervention nul", (d) => d.entities.interventions.push({ id: "i1", variantId: "v1", role: "formateur", category: "animation", durationMin: 5, unit: "apprenant", headcount: 0 }), false],
    ["échelle à un seul niveau", (d) => d.entities.scales.push({ id: "sc1", levels: ["a"] }), false],
    ["lien d'évaluation sans critères", (d) => (d.relations.assessmentLinks[0].criterionIds = []), true],
  ];
  it.each(cases)("verdict : %s", (_n, mutate, valid) => {
    const d = t01() as any;
    mutate(d);
    expect(parse(d).success).toBe(valid);
  });

  it.each(cases.filter((c) => !c[2] && c[3]))("message d'erreur : %s", (_n, mutate, _v, msg) => {
    const d = t01() as any;
    mutate(d);
    const r = parse(d);
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.message).join(" | ")).toContain(msg);
  });

  it("refuse les entrées qui ne sont pas des objets, sans lever d'exception", () => {
    for (const v of [null, undefined, 42, "x", [], {}, { project: {} }]) expect(parse(v).success).toBe(false);
  });

  it("enveloppe : version inconnue, somme de contrôle malformée, date manquante refusées", async () => {
    const env: any = await buildEnvelope(t01(), "g1-spike", new Date("2026-11-30T12:00:00Z"));
    for (const mutate of [(e: any) => (e.schemaVersion = "atelier-9"), (e: any) => (e.checksum = "xyz"), (e: any) => delete e.exportedAt]) {
      const e = structuredClone(env);
      mutate(e);
      expect(EnvelopeSchema.safeParse(e).success).toBe(false);
    }
  });
});
