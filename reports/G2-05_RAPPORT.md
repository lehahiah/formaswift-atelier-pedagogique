# G2-05 : objectifs et grains, couverture, « + Objectif » sur la carte

Date : 30/11/2026. Branche `g2/objectifs` (issue de `g2/carte-plus`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Objectifs et grains (F03) avec liens explicites, couverture (T01), et, comme accepté par la direction, une commande « Objectif » à partir d'un nœud de la carte.

## Travaux réalisés
- **Domaine** (`src/domain/objectives.ts`) : créer, renommer, lier ou délier un objectif à des compétences ; créer, renommer un grain, le relier à des objectifs, lui donner une durée indicative (entier ≥ 0, facultative, jamais additionnée) ; suppression d'un objectif ou d'un grain avec aperçu des dépendants et confirmation (les activités, évaluations et séquences sont **détachées, jamais supprimées**) ; suggestions explicables et facultatives (`adviseObjective`) : verbe peu observable, plusieurs actions reliées par « et » avec découpage proposé, intitulé trop court.
- **Contrôles** : alertes `GRAIN_SANS_OBJECTIF` et `OBJECTIF_SANS_COMPETENCE`, jamais bloquantes.
- **Interface** : section « Objectifs et grains » (cartes d'objectifs, couverture prévue, liaison aux compétences, suggestions avec « Pourquoi », « Créer N objectifs séparés », « Ignorer »), historique Annuler/Rétablir **commun avec la carte**. Sur la carte : bouton « + Objectif » au-dessus du nœud actif, touche **O**, bouton de la barre ; l'objectif créé est lié au nœud et le champ d'intitulé reçoit le focus.
- Exemple T01 : les grains reçoivent un intitulé lisible à l'ouverture (la reconstruction n'en avait pas).

## Tests
`npm test` : **243 tests, 243 réussis**, deux exécutions complètes consécutives. Ajoutés : 15 tests de domaine, 12 de bout en bout (T01 : 3 objectifs liés, couverture 3 sur 3 ; création, renommage, liaison, suggestions, découpage, suppression avec aperçu et annulation, grains, « + Objectif », touche O, historique commun, alertes). Mutation vérifiée : retirer le détachement des activités à la suppression fait échouer le test de suppression.

## Anomalies trouvées et corrigées
- **A-28** : deux zones d'état et deux paires Annuler/Rétablir dans la page rendaient ambigus des sélecteurs de tests de la carte ; tests ciblés sur la première zone. Défaut de test, pas du produit.
- **A-29** : le test des « + » comptait le nouveau bouton « + Objectif » ; il le distingue maintenant.
- **A-30** : le gabarit `dialog` fermé de la carte masquait celui de la section objectifs dans un sélecteur ; tests ciblés sur `dialog[open]`.
- **A-31** : grains de l'exemple affichés avec leur identifiant technique (vu sur capture) ; intitulés lisibles ajoutés, repère « Sans titre » pour un grain sans intitulé.

## Limites
1. Chromium seulement ; lecteur d'écran non testé ; téléphone réel non testé (captures à 390 px émulées).
2. Les champs d'un objectif au-delà de l'intitulé (action, résultat, conditions, niveau) ne sont **pas modélisés**.
3. Les règles de suggestion sont lexicales (liste de verbes en français) : indicatives, à valider par une personne du métier.
4. Historique d'annulation en mémoire seulement (G2-19) ; relecture non indépendante ; aucun utilisateur réel (T11).

## Prochaine action
Au choix de la direction : G2-18 (carte et exports Word/PDF dans l'application), G2-13 (italiques), ou les essais humains G2-06 et G2-07.
