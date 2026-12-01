# G2-24 : taxonomie de Bloom interactive (choix du verbe d'action)

Date : 01/12/2026. Branche `g2/bloom` (issue de `g2/plateforme`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Une taxonomie de Bloom interactive : choisir un verbe, avec des bulles d'explication pour aider à choisir selon les niveaux ; reprendre et améliorer le prototype de la direction. Maquette validée puis mise en œuvre.

## Réalisé
- **Domaine** (`src/domain/bloom.ts`) : six marches avec définition, question à se poser, preuve observable, phrase d'aide au choix, hésitation avec la marche voisine, 42 verbes avec sens et exemple ; `findVerb`, `isObservableVerb`, `splitObjective`, `bloomLevelOf`, `composeObjective`. Liste des verbes non observables partagée avec les suggestions existantes.
- **Fenêtre de choix** (`BloomPicker`) : aide au choix, escalier des six marches (dégradé de turquoise de la charte, version sombre), verbes avec bulles (survol et clavier), fiche du verbe, verbe personnalisé (refus des verbes non observables, reconnaissance des verbes de la liste), phrase de l'objectif, aide-mémoire SMART. Modale native : Échap ferme sans rien changer.
- **Intégration** : bouton « Choisir un verbe (taxonomie de Bloom) » dans le formulaire d'objectif et dans le détail d'un objectif (verbe d'ouverture et complément repris) ; bouton « Choisir un verbe d'action » dans la suggestion « verbe vague » ; pastille « Marche n · nom » sur les objectifs.

## Tests
`npm test` : **276 tests, 276 réussis, trois exécutions complètes consécutives**. 16 ajoutés : 8 de domaine (données, unicité des verbes, verbes non observables, découpage, marche d'un objectif, composition, cohérence avec les suggestions) et 8 de bout en bout (parcours complet depuis l'aide au choix jusqu'à l'objectif créé et sa marche, bulles au survol et au clavier, fiche du verbe, verbe personnalisé, Échap et Annuler, reformulation d'un objectif existant sans changer identifiant ni liens, suggestion « verbe vague », téléphone sans défilement horizontal). Mutation : rendre tout verbe observable fait échouer les tests.

## Anomalies trouvées et corrigées
- **A-38** : sur la maquette, la classe de l'encadré (`rose`) entrait en collision avec celle de la barre rose ; trouvé sur capture, corrigé avant intégration.
- **A-39** : sur la maquette, les bulles débordaient à droite sur téléphone (défilement horizontal) ; supprimées sur petit écran, la fiche du verbe les remplace.
- **A-40** : défaut du prototype d'origine : la condition d'affichage mêlait « ou » et « et » (le contexte ne s'affichait que dans un cas) ; le verbe « comprendre » y était proposé comme verbe d'action.
- Le bouton ajouté après le champ d'objectif change l'ordre de tabulation ; le test clavier existant a été ajusté, pas la règle.

## Limites
1. **Contenu non vérifié** : listes de verbes, définitions et exemples rédigés par FormaSwift d'après la taxonomie révisée ; les deux sources de la direction n'ont pas pu être lues (réseau). À relire par la direction.
2. Les critères SMART ne sont pas enregistrés (pas de champ dans le schéma) : G2-25.
3. Le verbe est repéré par le premier mot de l'intitulé ; un intitulé qui commence autrement n'a pas de marche affichée.
4. Chromium seulement ; téléphone réel et lecteur d'écran non testés ; mode sombre non vérifié à l'œil.
5. Aucun utilisateur extérieur (T11) ; relecture non indépendante.

## Prochaine action
Relecture des verbes par la direction (et lecture des deux sources si le réseau est ouvert), puis G2-18 (exports dans l'application) ou G2-22 (syllabus et programme).
