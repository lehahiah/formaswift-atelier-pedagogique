# G2-01 : compléter le schéma de données

Date : 30/11/2026. Branche `g2/schema-complet`. Statut : **accepté techniquement** (spike), non validé par la direction, non audité indépendamment.

## Mission et objectif
Compléter le schéma G1 (variantes, modules, parcours, sessions, adaptations, accompagnement, échelles, critères par objectif) et prouver T02, T04 et T09 au niveau des données (acceptation G2-01 du backlog).

**Dépendance non levée** : G2-01 dépend de G2-00 (arbitrages de la direction). Je l'ai lancé sur instruction explicite de poursuivre, **sans** que l'écart au modèle V0.1 (DEC-G1-003) ni le choix du moteur PDF soient tranchés. Les choix faits sont réversibles et signalés (DEC-G2-001 à 003).

## Documents consultés
Ceux de G1 (relus selon les besoins) : `Modele_Donnees`, `Organisation_Multimodale` (calculs, règles OM01 à OM12, recette), `Evaluation_Alignement` (AssessmentLink, critères, échelles), `Accessibilite_Accompagnement` (A06, A10, SupportAction), cahier V0.2 (T02, T03, T04, T09). **Je n'ai pas relu les originaux sur le Drive pendant G2-01** : je me suis appuyé sur le contenu lu en G1.

## Travaux réalisés
- Schéma `atelier-0.2` (Zod) et variante `zod/mini` : spécification `docs/specifications/SCHEMA_ATELIER_0.2.md`.
- Migration `atelier-0.1` vers `atelier-0.2` : la somme de contrôle d'un export 0.1 est vérifiée **avant** migration ; la fixture T01 migre aussi directement.
- Calculs par variante : `computePaths`, `computeDuration`, `computeCoverage`, `computeResources`, `computeModality`, `computeLoad`.
- `duplicateVariant` (remappage de tous les identifiants internes).
- Validateurs : liens entre variantes refusés, cycles de parcours, liens d'évaluation, plans, plus conseils OM01, OM04, OM08, A06, A10 calculés par variante.
- Instantané par variante ; exports Word et PDF avec intervalle de durée et tableau des parcours.

## Tests
`npm test` : **152 tests, 152 réussis** (+47 depuis G1 : 40 dans `g2-schema.test.ts`, 6 nouveaux cas d'équivalence `zod/mini`, 1 export T04). Les 111 tests de G1 ont été adaptés au nouveau schéma, sans en retirer. **Trois mutations volontaires** (charge multipliée pour toute unité ; suppression du refus de lien entre variantes ; répartition sur le premier chemin au lieu du plus long) font échouer 2, 3 et 1 tests ; code restauré.

## Preuves
| Cas | Résultat |
|---|---|
| T04 | chemins de 80 et 100 min, `totalMin` nul (pas de total unique), jamais 120 ; Word et PDF affichent « 1 h 20 à 1 h 40 selon le parcours » et le tableau des parcours (page du PDF regardée) |
| T02 | 840 = 420 P + 180 S + 240 A ; lieu 420/420, synchronisation 600/240 ; charge 110 min hors préparation, coanimation 120 h-personnes pour 60 min apprenant |
| T03 | cinq cas OM04 dont phase réflexive distincte et composantes inconnues |
| T09 | copie valide, source intacte, alerte uniquement dans la variante concernée, aucun lien entre variantes, instantané sans mélange |
| Migration | export 0.1 (checksum) : migré, contenu identique à la fixture normalisée, 120 min |

Poids : schéma `zod/mini` + calculs + migration : 30 Ko minifiés (10 Ko gzip), contre 25,6 Ko avant l'extension.

## Décisions
DEC-G2-001 (liens explicites quand ils portent une donnée, remplace en partie DEC-G1-003), DEC-G2-002 (variantes), DEC-G2-003 (parcours).

## Anomalies et points trouvés en route
- **A-15** : `validateProject` recalcule les conseils sur un modèle potentiellement invalide ; corrigé : les conseils ne sont calculés qu'en l'absence d'erreur (sinon bruit trompeur).
- **A-16** : la somme brute des activités d'une séquence (1 h 00 pour 20 + 40 min d'alternatives) s'affichait comme durée de séquence ; corrigé : « Selon le parcours » ; vu à l'œil sur le PDF de T04.
- **A-17** : titre « Parcours alternatifs » séparé de son tableau en bas de page ; corrigé (`keepNext`, `break-after`).
- Erreurs de mes tests : arithmétique (840 moins 80 = 760, pas 720), jeu de données AFEST avec une évaluation orpheline, durée cible (2 h) confondue avec durée prévue. Le produit était correct, les tests faux.

## Limites et points ouverts
1. **Écart au modèle V0.1** partiellement levé (liens avec données), **pas encore validé** par la direction.
2. **Non couvert** : voir `SCHEMA_ATELIER_0.2.md` (CatalogEntry, PersonalTemplate, StoryboardUnit, ExportProfile, statuts R01, règles OM02, OM05 à OM07, OM09 à OM12, C04 à C10).
3. **Énumération des parcours** exponentielle dans le pire cas (plafond 1000) ; pas de test de performance sur de gros graphes.
4. **Exports** : la répartition par modalité, la charge et l'accompagnement existent en calcul mais **ne sont pas dans les documents**.
5. **`validate.ts` et `envelope.ts` utilisent encore le schéma Zod complet** (G2-02 inchangé).
6. **Pas d'interface** : aucun écran ne manipule ces entités ; la carte mentale n'a pas été étendue (modules, variantes).
7. **Relecture non indépendante**, mêmes réserves qu'en G1 ; les données de test (T02, T03, T04) sont construites par moi à partir des chiffres de la spécification, pas issues de FormaSwift.
8. La suppression d'une variante, la fusion et la comparaison de variantes ne sont pas traitées.

**Niveau de confiance** : élevé sur le calcul et l'isolement des variantes (testés, mutations vérifiées) ; moyen sur la fidélité au modèle V0.1 ; faible sur l'adéquation aux usages réels (aucune donnée métier réelle, aucun utilisateur).

## Prochaine action
Faire trancher G2-00 (en particulier l'écart au modèle V0.1), puis G2-02 (brancher les validateurs sur `zod/mini`) avant G2-03 (code de production).
