# G2-28 : éditeur du déroulé (espace Activités)

Date : 01/12/2026. Branche `g2/activites` (issue de `main` après la fusion de la demande n° 1). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Suite de G2-22 : sans déroulé, durée, modalités, méthodes et évaluation du programme ne se remplissent qu'à la main. Maquette validée, avec le choix d'un seul menu pour le format de l'activité (apport théorique, travail en groupe, travail individuel ; « mise en situation » ajoutée).

## Réalisé
- **Espace Activités** (menu, compteur, étape « Construire le déroulé » du parcours, exemple de l'étape) : séquences et activités, chacune avec titre, durée, **format**, lieu (synchronisation si à distance) et objectifs travaillés ; monter, descendre, supprimer ; évaluations (pendant une activité ou autonomes), objectifs jugés, critères de réussite.
- **À droite, en direct** : durée (partielle si une durée manque), modalités, formats, couverture de chaque objectif (activité, évaluation, critère), mentions du programme alimentées (durée, modalités, méthodes, évaluation, contenu), « À regarder » (conseils, rien ne bloque).
- **Domaine** (`src/domain/scenario.ts`) : opérations pures et testées ; champ `format` facultatif sur l'activité (additif, schéma inchangé).
- **Programme et syllabus** : méthodes tirées des formats ; colonne Format dans le plan développé ; mention « Méthodes mobilisées » partielle tant qu'un format manque.
- Décision DEC-G2-016.

## Tests
`npm test` : **317 tests, 317 réussis, trois exécutions complètes consécutives**. 18 ajoutés : 8 de domaine (création, mise à jour et refus, objectifs, déplacement entre séquences, suppression avec nettoyage, séquences, évaluations et critères avec couverture, aller-retour JSON du format) et 10 de bout en bout (exemple sans rien supposer, lieu et format qui alimentent le programme et l'export, ajout avec titre prêt à saisir, durée et refus d'une valeur négative, synchronisation, déplacement, suppression et annulation, évaluations et critères, étape du parcours, téléphone). Mutation : empêcher l'enregistrement du format fait échouer 3 tests.

## Anomalies trouvées
- **A-45** : première mise en page des lignes d'activité en grille de six colonnes : le titre se réduisait à zéro dans la colonne principale ; vu sur capture, refait en lignes qui passent à la ligne.
- **A-46** : défaut de mon test : taper un titre accentué avec les touches juste après la mise au point mélangeait l'ordre des lettres dans l'automate de test ; les tests remplissent maintenant le champ. À surveiller en usage réel (non reproduit à la main).
- **A-47** : mes erreurs d'arithmétique dans deux attentes de test (durées de mises en situation) ; corrigées, le produit était juste.

## Limites
1. **Critères** : un critère juge tous les objectifs reliés à son évaluation ; pas encore de critère propre à un objectif.
2. **Ressources** (supports, grilles) : affichées dans le programme mais **non éditables** ici.
3. **Un seul parcours** : pas d'arêtes de parcours alternatives ni de variantes dans l'éditeur ; pas de séances, intervenants ni accompagnement.
4. **Lecture au clavier** des lignes d'activité non éprouvée avec un lecteur d'écran ; Chromium seulement ; mode sombre non vérifié à l'œil ; aucun utilisateur extérieur ; relecture non indépendante.
5. La mention « Modalités d'évaluation » reste « Partielle » tant que la sanction éventuelle n'est pas indiquée dans l'espace Export.

## Prochaine action
Essai de l'espace Activités par la direction, puis G2-18 (export Word et exports dans l'application).
