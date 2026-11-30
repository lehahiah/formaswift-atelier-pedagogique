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
| DEC-G1-003 | Liens N:N en tableaux d'identifiants ; `ActivityAssessment` réduit | **Écart au modèle V0.1, à faire valider** | Oui | |
| DEC-G1-004 | Carte : modèle propre, arbre ARIA, SVG maison ; React Flow non retenu à ce stade | Décision technique | Oui | |
| DEC-G1-005 | Export Word avec `docx` | Décision technique | Oui | |
| DEC-G1-006 | PDF : voies A, B, C comparées | **À arbitrer par la direction** | Oui | |
| DEC-G1-007 | Persistance IndexedDB, révision précédente, somme de contrôle | Décision technique | Oui | |
| DEC-G1-008 | `zod/mini` côté client | Recommandée pour G2 | Oui | |
| DEC-G1-009 | Registre des licences | Contrôle documentaire | Oui | |
| DEC-G1-010 | Numérotation des missions | Décision documentaire | Oui | |
| DEC-G2-001 | Liens explicites quand ils portent une donnée (`AssessmentLink`, `activityIds`) | **Remplace en partie DEC-G1-003 ; à valider avec l'écart au modèle V0.1** | Oui | |
| DEC-G2-002 | Variantes : périmètre, duplication, aucun lien entre variantes | Décision technique | Oui | |
| DEC-G2-003 | Parcours : graphe acyclique, durées par chemin, répartition sur le chemin le plus long | Décision technique | Oui | |
