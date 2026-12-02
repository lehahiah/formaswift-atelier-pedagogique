/** Petits confettis (turquoise et rose de la charte) : décor discret, jamais bloquant, absent si l'utilisateur demande moins d'animations. */
export function burst(x: number, y: number): void {
  if (typeof document === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#00B6A3", "#6CC5C0", "#F497AB", "#007A6E"];
  for (let i = 0; i < 12; i++) {
    const b = document.createElement("i");
    b.setAttribute("aria-hidden", "true");
    Object.assign(b.style, { position: "fixed", left: `${x}px`, top: `${y}px`, width: "9px", height: "9px", borderRadius: "50%", background: colors[i % 4], pointerEvents: "none", zIndex: "60" });
    document.body.appendChild(b);
    const a = (i / 12) * Math.PI * 2, d = 40 + Math.random() * 50;
    const anim = b.animate(
      [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.3)`, opacity: 0 }],
      { duration: 700 + Math.random() * 300, easing: "cubic-bezier(.15,.8,.3,1)" },
    );
    anim.onfinish = () => b.remove();
  }
}

/** Conseils contextuels : courts, facultatifs, par espace. La clé est « accueil » ou le nom de l'espace du projet. */
export const TIPS: Record<string, string> = {
  accueil: "Cliquez sur un exemple : vous verrez à quoi ressemble un projet avant de saisir le vôtre.",
  vue: "Un objectif sans activité ni évaluation reste « à regarder » : rien ne bloque, c'est un repère.",
  fiche: "Le besoin et le public peuvent rester courts : vous pourrez les préciser plus tard.",
  carte: "Une branche n'est pas forcément un module : décomposez d'abord la situation professionnelle.",
  objectifs: "Commencez par un verbe d'action observable : identifier, reformuler, rédiger.",
  controles: "Ces conseils sont facultatifs : vous gardez toujours la main.",
  export: "La sauvegarde téléchargée protège votre travail : gardez le fichier en dehors du navigateur.",
};

/** Exemples de projets : un clic remplit titre, besoin et public (à modifier avant de créer). */
export const EXAMPLES = [
  { title: "Exercer la fonction de tuteur de stage", need: "Des tuteurs désignés sans préparation : accueil et suivi des stagiaires très variables d'un service à l'autre.", audience: "Salariés volontaires ou désignés comme tuteurs, 8 à 12 personnes" },
  { title: "Animer une réunion efficace", need: "Des réunions trop longues, sans décision ni compte rendu.", audience: "Managers et chefs de projet" },
  { title: "Accueillir un nouvel arrivant", need: "Une intégration inégale qui allonge le temps de prise de poste.", audience: "Responsables d'équipe et référents d'accueil" },
  { title: "Conduire un entretien annuel", need: "Des entretiens vécus comme une formalité, sans objectifs partagés.", audience: "Encadrants de proximité" },
] as const;
