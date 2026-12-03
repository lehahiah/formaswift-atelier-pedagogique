# Registre des décisions

Décisions G0 (D001 à D010) : voir `DECISIONS.md` sur le Drive, inchangées. Mises à jour ci-dessous.

| ID | Décision | Statut | Réversibilité | Fiche |
|---|---|---|---|---|
| D005 | Sans compte ni IA ; local-first | **Confortée par G1** : persistance locale et génération cliente prouvées | Oui | DEC-G1-007 |
| D007 | Pas de dépôt distant sans arbitrage | **Levée pour ce dépôt** par la demande de la direction | Oui | DEC-G1-001 |
| D008 | Dépôt local isolé pour G1 | **Remplacée** par un dépôt privé dédié | Oui | DEC-G1-001 |
| D009 | Identifiants distincts par domaine | **Confirmée** : 4 familles d'identifiants en collision entre documents (E, A, C, D), voir la relecture | Oui | à intégrer au schéma en G2 |
| DEC-G1-001 | Dépôt dédié privé, branche `g1/faisabilite` | Arbitré par la direction | Oui | docs/decisions |
| DEC-G1-002 | Schéma `atelier-0.1` et adaptateur de fixture | Décision technique | Oui | |
| DEC-G1-003 | Liens N:N en tableaux d'identifiants ; `ActivityAssessment` réduit | **Remplacé en partie par DEC-G2-001 ; écart validé par la direction le 30/11 (DEC-G2-005)** | Oui | |
| DEC-G1-004 | Carte : modèle propre, arbre ARIA, SVG maison ; React Flow non retenu à ce stade | Décision technique | Oui | |
| DEC-G1-005 | Export Word avec `docx` | Décision technique | Oui | |
| DEC-G1-006 | PDF : voies A, B, C comparées | **Arbitré le 30/11 : DEC-G2-004** | Oui | |
| DEC-G1-007 | Persistance IndexedDB, révision précédente, somme de contrôle | Décision technique | Oui | |
| DEC-G1-008 | `zod/mini` côté client | Recommandée pour G2 | Oui | |
| DEC-G1-009 | Registre des licences | Contrôle documentaire | Oui | |
| DEC-G1-010 | Numérotation des missions | Décision documentaire | Oui | |
| DEC-G2-001 | Liens explicites quand ils portent une donnée (`AssessmentLink`, `activityIds`) | **Remplace en partie DEC-G1-003 ; validé le 30/11 (DEC-G2-005)** | Oui | |
| DEC-G2-002 | Variantes : périmètre, duplication, aucun lien entre variantes | Décision technique | Oui | |
| DEC-G2-003 | Parcours : graphe acyclique, durées par chemin, répartition sur le chemin le plus long | Décision technique | Oui | |
| DEC-G2-004 | Moteur PDF : react-pdf par défaut, étude de l'impression du navigateur | **Arbitré par la direction (30/11)** | Oui | |
| DEC-G2-005 | Écart au modèle V0.1 validé | **Validé par la direction (30/11)** | Oui | |
| DEC-G2-006 | Next.js en export statique | **Choisi par la direction (30/11)** | Oui tant que `src/domain` reste indépendant | |
| DEC-G2-007 | Charte V1.4 validée | **Validée par la direction (30/11)** | Oui | |
| DEC-G2-008 | Fixture du Drive conservée | **Décidé (30/11)** | Oui | |
| DEC-G2-009 | Pas d'italique avec Manrope | **Décidé (30/11)** | Oui | |
| DEC-G2-010 | Une seule définition du schéma (zod/mini) ; domaine dans `src/domain` | Décision technique | Oui | |
| DEC-G2-011 | Éditeur de carte sans glisser-déposer ; historique en mémoire | Décision technique | Oui | |
| DEC-G2-025 | Versions adaptées à un groupe dans le même projet ; écarts calculés et justifiés | **Décidé avec la direction (02/12)** | Oui | |
| DEC-G2-026 | Créer un projet à partir d'un programme ou d'un syllabus existant ; relecture avant création, rien d'inventé | **Décidé avec la direction (02/12)** | Oui | |
| DEC-G2-027 | Modalités d'évaluation proposées selon le niveau visé (correspondance FormaSwift d'après Bloom), conseil non bloquant, mention du programme proposée | **Décidé avec la direction (03/12)** | Oui | |
| DEC-G2-028 | Copier le document ou une partie : HTML propre et texte simple, mentions entre crochets, copyright sur le document entier seulement | **Décidé avec la direction (03/12)** | Oui | |
