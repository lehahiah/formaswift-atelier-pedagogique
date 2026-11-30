import { describe, expect, it } from "vitest";
import { buildEnvelope } from "../../spikes/data-model/src/index.ts";
import { EnvelopeSchema, ProjectDataSchema } from "../../spikes/data-model/src/schema-full.ts";
import { EnvelopeSchemaMini, ProjectDataSchemaMini } from "../../spikes/data-model/src/schema-mini.ts";
import { t01 } from "../helpers.ts";

/** Le schéma `zod/mini` doit accepter et refuser exactement les mêmes entrées que le schéma complet. */
const both = (v: unknown) => [ProjectDataSchema.safeParse(v).success, ProjectDataSchemaMini.safeParse(v).success] as const;

describe("DEC-G1-008 : zod/mini équivalent à zod sur le schéma atelier-0.1", () => {
  it("accepte T01 normalisé et l'enveloppe d'export (somme de contrôle comprise)", async () => {
    expect(both(t01())).toEqual([true, true]);
    const env = await buildEnvelope(t01(), "g1-spike", new Date("2026-11-30T12:00:00Z"));
    expect(EnvelopeSchema.safeParse(env).success).toBe(true);
    expect(EnvelopeSchemaMini.safeParse(env).success).toBe(true);
  });

  const mutations: [string, (d: any) => void][] = [
    ["identifiant vide", (d) => (d.entities.activities[0].id = "")],
    ["durée négative", (d) => (d.entities.activities[0].durationMin = -1)],
    ["durée fractionnaire", (d) => (d.entities.activities[0].durationMin = 1.5)],
    ["durée absente (undefined)", (d) => delete d.entities.activities[0].durationMin],
    ["durée null (inconnue) : valide", (d) => (d.entities.activities[0].durationMin = null)],
    ["type de relation inconnu", (d) => (d.relations.nodeRelations[0].type = "inconnu")],
    ["tableau remplacé par une chaîne", (d) => (d.entities.nodes = "x")],
    ["champ obligatoire manquant (titre)", (d) => delete d.project.title],
    ["titre vide", (d) => (d.project.title = "")],
    ["objectiveIds non tableau", (d) => (d.entities.grains[0].objectiveIds = "o1")],
    ["activityIds vide (évaluation autonome) : valide", (d) => (d.entities.assessments[0].activityIds = [])],
    ["activityIds numérique", (d) => (d.entities.assessments[0].activityIds = 3)],
    ["aucune variante", (d) => (d.entities.variants = [])],
    ["lieu d'activité inconnu", (d) => (d.entities.activities[0].location = "ailleurs")],
    ["situation AFEST valide", (d) => (d.entities.activities[0].situation = "afest")],
    ["effectif d'intervention nul", (d) => d.entities.interventions.push({ id: "i1", variantId: "v1", role: "formateur", category: "animation", durationMin: 5, unit: "apprenant", headcount: 0 })],
    ["échelle à un seul niveau", (d) => d.entities.scales.push({ id: "sc1", levels: ["a"] })],
    ["lien d'évaluation sans critères : valide", (d) => (d.relations.assessmentLinks[0].criterionIds = [])],
    ["type de nœud valide", (d) => (d.entities.nodes[0].type = "competence")],
    ["type de nœud invalide", (d) => (d.entities.nodes[0].type = "autre")],
    ["durée cible null : valide", (d) => (d.project.durationTargetMin = null)],
  ];
  it.each(mutations)("mêmes verdicts : %s", (_n, mutate) => {
    const d = t01() as any;
    mutate(d);
    const [full, mini] = both(d);
    expect(mini).toBe(full);
  });

  it.each(mutations)("mêmes messages et chemins d'erreur : %s", (_n, mutate) => {
    const d = t01() as any;
    mutate(d);
    const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) => (r.success ? [] : r.error!.issues.map((i) => `${i.path.join(".")} : ${i.message}`)).sort();
    expect(issues(ProjectDataSchemaMini.safeParse(d) as any)).toEqual(issues(ProjectDataSchema.safeParse(d) as any));
  });

  it("mêmes verdicts sur des entrées qui ne sont pas des objets", () => {
    for (const v of [null, undefined, 42, "x", [], {}, { project: {} }]) {
      const [full, mini] = both(v);
      expect(mini).toBe(full);
      expect(full).toBe(false);
    }
  });

  it("enveloppe : version, somme de contrôle malformée", async () => {
    const env: any = await buildEnvelope(t01(), "g1-spike", new Date("2026-11-30T12:00:00Z"));
    for (const mutate of [(e: any) => (e.schemaVersion = "atelier-9"), (e: any) => (e.checksum = "xyz"), (e: any) => delete e.exportedAt]) {
      const e = structuredClone(env);
      mutate(e);
      expect(EnvelopeSchemaMini.safeParse(e).success).toBe(EnvelopeSchema.safeParse(e).success);
      expect(EnvelopeSchemaMini.safeParse(e).success).toBe(false);
    }
  });
});
