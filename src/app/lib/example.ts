import { bloomLevelOf, fixtureToAtelier, type ProjectData } from "../../domain";
import { buildView, flatten } from "../../domain/mindmap/model";
import fixture from "../../../fixtures/T01_fixture.json";

/** Exemple affiché à chaque étape du parcours : tiré de l'exemple « Gérer un désaccord professionnel », jamais copié dans les projets. */
export type StepKey = "fiche" | "carte" | "objectifs" | "activites" | "controles" | "export";
export interface StepExample { title: string; lines: string[]; note: string }

let cache: ProjectData | null = null;
const example = (): ProjectData => (cache ??= fixtureToAtelier(fixture as unknown as Record<string, unknown>));

export function stepExample(key: StepKey): StepExample {
  const d = example();
  switch (key) {
    case "fiche":
      return {
        title: "Exemple de fiche",
        lines: [`Titre : ${d.project.title}`, `Besoin : ${d.project.need ?? ""}`, `Public : ${d.project.audience ?? ""}`],
        note: "Quelques lignes suffisent : vous pourrez préciser plus tard.",
      };
    case "carte":
      return {
        title: "Exemple de carte des compétences",
        lines: flatten(buildView(d).roots).map((n) => `${"    ".repeat(n.depth)}${n.depth === 0 ? "" : "• "}${n.label}`),
        note: "Une compétence principale, puis ses composantes. Une branche n'est pas forcément un module.",
      };
    case "objectifs":
      return {
        title: "Exemple d'objectifs",
        lines: d.entities.objectives.map((o) => { const b = bloomLevelOf(o.label); return `${o.label}${b ? ` (marche ${b.level}, ${b.name})` : ""}`; }),
        note: "Un verbe d'action observable, puis ce que l'apprenant fait. Le bouton « Choisir un verbe » vous aide.",
      };
    case "activites":
      return {
        title: "Exemple de déroulé",
        lines: [...d.entities.sequences.map((q) => `${q.title} : ${d.entities.activities.filter((a) => a.sequenceId === q.id).map((a) => `${a.title}${a.durationMin === null ? "" : ` (${a.durationMin} min)`}`).join(" ; ")}`), `Évaluations : ${d.entities.criteria.map((c) => c.label).join(" ; ")}`],
        note: "Chaque activité a une durée, un format (théorique, groupe, individuel, mise en situation), un lieu et les objectifs qu'elle travaille.",
      };
    case "controles":
      return {
        title: "Exemple de contrôles",
        lines: ["Aucune alerte de conception : chaque objectif est lié à une compétence, une activité et une évaluation.", "Si un objectif commençait par « Comprendre », une suggestion proposerait un verbe observable."],
        note: "Ces conseils sont facultatifs : rien ne bloque.",
      };
    case "export":
      return {
        title: "Exemple de sauvegarde",
        lines: ["Fichier « gerer-un-desaccord-professionnel.json » : le projet complet, avec sa somme de contrôle.", "Il se réimporte tel quel depuis l'accueil, dans ce navigateur ou un autre."],
        note: "Le fichier est votre vraie sauvegarde : le navigateur peut effacer ses données.",
      };
  }
}
