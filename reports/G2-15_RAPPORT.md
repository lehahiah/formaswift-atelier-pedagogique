# G2-15 : navigation par espaces (menu à gauche)

Date : 30/11/2026. Branche `g2/navigation` (issue de `g2/objectifs`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
La direction trouvait la page projet peu ergonomique (tout sur une seule page). Maquette cliquable approuvée, puis mise en œuvre dans l'application. Le menu à gauche est apprécié.

## Réalisé
- **Six espaces** (Vue d'ensemble, Fiche, Carte, Objectifs, Contrôles, Export), un seul visible à la fois, par fragment d'URL. Menu à gauche avec compteurs et alertes ; barre d'onglets en bas sur téléphone.
- **Vue d'ensemble** : trois jauges de couverture, synthèse, « À regarder » avec boutons « Voir » vers l'espace concerné, **mode guidé** facultatif (cinq étapes, mémorisé).
- **Objectifs** : lignes repliées avec titre, compétence, pastilles de couverture et état ; onglets Objectifs et Grains.
- **Carte** : « + Objectif » ouvre l'espace Objectifs avec l'intitulé prêt à saisir.
- Accessibilité : `aria-current` sur l'espace, `aria-expanded` sur les lignes, focus sur le titre de l'espace à l'arrivée.
- Décision : `docs/decisions/DEC-G2-012.md`.

## Tests
`npm test` : **251 tests, 251 réussis**, deux exécutions complètes consécutives. 8 tests ajoutés (`tests/navigation.browser.test.ts`) : menu et page courante, fragment d'URL, retour arrière, lien direct et fragment inconnu, focus du titre, « À regarder », lignes repliées et onglets, mode guidé mémorisé, **téléphone sans défilement horizontal sur les six espaces** (toucher émulé), persistance entre espaces. Les 35 tests existants de l'application, de la carte et des objectifs ont été **adaptés à la navigation** (ils vont d'abord dans l'espace voulu) sans changer ce qu'ils vérifient. Mutation : retirer l'écoute du fragment d'URL fait échouer 6 des 8 tests.

## Limites
1. Chromium seulement ; lecteur d'écran non testé ; téléphone réel non testé (émulation à 390 px).
2. La page Carte reste dense (barre d'outils longue) : le panneau latéral de la maquette n'est pas fait (G2-21).
3. Quand on quitte l'espace Carte, la sélection du nœud est perdue (l'historique et les données, non).
4. L'ergonomie n'a pas été éprouvée par une personne extérieure (T11) ; seule la direction a essayé la maquette.
5. Relecture non indépendante.

## Prochaine action proposée
G2-21 : carte avec panneau du nœud sélectionné et barre d'outils allégée (c'est elle qui reste la plus chargée), puis essai avec une personne extérieure.
