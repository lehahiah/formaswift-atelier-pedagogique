"use client";
import { useEffect, useRef } from "react";
import { stepExample, type StepKey } from "../lib/example";

/** Aide de l'espace courant : à quoi il sert, comment faire, un exemple, et comment joindre FormaSwift. */
type HelpKey = "accueil" | "vue" | StepKey;
interface Help { title: string; purpose: string; steps: string[]; tip?: string }

const HELP: Record<HelpKey, Help> = {
  accueil: {
    title: "Bien démarrer",
    purpose: "L'atelier vous aide à concevoir une formation pas à pas, puis produit le programme, le syllabus et le dossier de conception à votre charte.",
    steps: ["Cliquez sur un exemple de titre, ou écrivez le vôtre.", "Ajoutez le besoin et le public si vous les connaissez (facultatif).", "Cliquez sur « Créer le projet » : un parcours en six étapes vous guide ensuite.", "Pour voir un projet terminé, ouvrez l'exemple « Gérer un désaccord professionnel »."],
    tip: "Vos projets restent dans ce navigateur : rien n'est envoyé ailleurs. Téléchargez régulièrement une sauvegarde depuis l'espace Export.",
  },
  vue: {
    title: "Vue d'ensemble",
    purpose: "Le tableau de bord du projet : ce qui est fait, ce qui reste à regarder.",
    steps: ["Suivez le parcours en bas à droite : l'étape en vert est la suivante.", "Les compteurs du menu de gauche indiquent combien d'éléments chaque espace contient.", "« À regarder » liste des conseils : ils ne bloquent jamais le travail."],
  },
  fiche: {
    title: "Fiche du projet",
    purpose: "Le cadre de la formation : son titre, le besoin auquel elle répond, le public visé, la durée cible.",
    steps: ["Décrivez le besoin en quelques lignes : la situation de travail à améliorer.", "Précisez le public (fonction, niveau, prérequis connus).", "Indiquez une durée cible si vous en avez une : l'atelier la comparera au déroulé."],
  },
  carte: {
    title: "Carte des compétences",
    purpose: "Décomposer la situation professionnelle visée en compétences, puis en composantes. C'est la base des objectifs.",
    steps: ["Cliquez sur « Ajouter une compétence principale » et nommez-la.", "Sélectionnez une compétence : des « + » permettent d'ajouter une composante, une compétence voisine ou un objectif.", "Vous avez un référentiel (fiche RNCP, REAC) ? « Importer un référentiel » préremplit la carte et les objectifs depuis un PDF ou un texte collé.", "« Annuler » défait la dernière action."],
    tip: "Une branche n'est pas forcément un module : l'ordre des séquences se décide plus tard, dans l'espace Activités.",
  },
  objectifs: {
    title: "Objectifs",
    purpose: "Ce que l'apprenant saura faire à la fin, de façon observable. Chaque objectif peut être relié à une ou plusieurs compétences de la carte.",
    steps: ["Écrivez l'objectif en commençant par un verbe d'action (identifier, rédiger, conduire…).", "« Choisir un verbe (taxonomie de Bloom) » vous aide à trouver le bon niveau.", "Dépliez un objectif pour préciser ses conditions, son critère de réussite et la vérification SMART.", "Les grains (onglet voisin) sont de petites unités d'apprentissage qui servent un ou plusieurs objectifs : facultatifs."],
  },
  activites: {
    title: "Déroulé et évaluations",
    purpose: "Organiser la formation : des séquences, des activités avec leur durée, leur format et leur lieu, puis les évaluations et leurs critères.",
    steps: ["Ajoutez une séquence, puis ses activités.", "Pour chaque activité : la durée en minutes, le format, le lieu, et les objectifs travaillés (cliquez sur leur nom).", "Ajoutez les évaluations : quand elles ont lieu, quels objectifs elles jugent, avec quels critères.", "La colonne de droite résume la durée, les modalités et ce que le déroulé apporte au programme."],
    tip: "Un groupe a des besoins particuliers ? « + Adapter pour un groupe » crée une version à partir de la référence : vous changez l'ordre, les durées, les activités ou le niveau visé, la référence reste intacte et chaque écart est relevé pour que vous puissiez le justifier.",
  },
  controles: {
    title: "Contrôles",
    purpose: "Une relecture automatique de la cohérence : objectif sans activité, activité sans durée, évaluation sans critère…",
    steps: ["Lisez chaque alerte et cliquez sur « Voir » pour aller à l'endroit concerné.", "Ces alertes sont des conseils : elles ne bloquent rien."],
  },
  export: {
    title: "Documents et sauvegarde",
    purpose: "Produire le programme de formation, le syllabus et le dossier de conception, et sauvegarder le projet.",
    steps: ["Renseignez « Établi par » (votre structure et votre nom) : ils figurent sur chaque document.", "Programme : la liste des mentions montre ce qui manque ; un clic sur une mention mène au champ à remplir.", "Exportez en Word pour retoucher, ou imprimez en PDF. Un brouillon est toujours possible.", "Téléchargez une sauvegarde du projet et gardez le fichier sur votre ordinateur."],
    tip: "L'atelier signale ce qui manque mais ne dit jamais « conforme » : la conformité Qualiopi est appréciée par l'auditeur.",
  },
};

const keyFromLocation = (): HelpKey => {
  if (typeof window === "undefined" || !window.location.pathname.startsWith("/projet")) return "accueil";
  const h = window.location.hash.replace("#", "");
  return (["vue", "fiche", "carte", "objectifs", "activites", "controles", "export"] as const).find((k) => k === h) ?? "vue";
};

/** Ouvre l'aide depuis n'importe où (bouton d'en-tête d'un projet, par exemple). */
export const openHelp = () => window.dispatchEvent(new Event("fs-help"));

export function HelpPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // l'espace courant est lu au rendu : le contenu est juste dès l'ouverture
  const key: HelpKey = open ? keyFromLocation() : "accueil";
  const h = HELP[key];
  const ex = key !== "accueil" && key !== "vue" ? stepExample(key) : null;
  return (
    <dialog ref={ref} className="helpdlg" aria-labelledby="help-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="helpin">
        <header><span className="lbl">Aide</span><h2 id="help-title">{h.title}</h2></header>
        <p>{h.purpose}</p>
        <h3>Comment faire</h3>
        <ol>{h.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        {h.tip && <p className="meta"><b>Bon à savoir :</b> {h.tip}</p>}
        {ex && (
          <details>
            <summary>{ex.title}</summary>
            <ul>{ex.lines.slice(0, 8).map((l, i) => <li key={i}>{l.trim()}</li>)}</ul>
            <p className="meta">{ex.note}</p>
          </details>
        )}
        <div className="helpcontact">
          <h3>Besoin d'un échange ?</h3>
          <p>Une question sur votre projet, vos documents ou Qualiopi : FormaSwift vous accompagne. <a href="https://www.formaswift.com" target="_blank" rel="noopener noreferrer">www.formaswift.com</a></p>
        </div>
        <div className="row"><button type="button" onClick={onClose}>Fermer</button></div>
      </div>
    </dialog>
  );
}
