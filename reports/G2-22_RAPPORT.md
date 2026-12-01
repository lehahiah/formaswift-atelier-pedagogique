# G2-22 : programme de formation et syllabus (étape 2)

Date : 01/12/2026. Branche `g2/programme` (issue de `g2/syllabus`, qui contient la liste des mentions). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Décisions de la direction (01/12)
La liste des 19 mentions, la fiche de l'organisme saisie une seule fois pour tous les projets et le contenu du syllabus sont validés. Voir DEC-G2-015.

## Réalisé
- **Modèle de données** : bloc facultatif `project.offer` (prérequis, reconnaissance et certification, financement, tarif, délais d'accès, sanction, formateurs, horaires, effectifs, résultats, date de mise à jour, référents, textes de repli pour durée, modalités, méthodes, évaluation). Additif, version de schéma `atelier-0.2` inchangée : les fichiers existants restent valides.
- **Fiche de l'organisme** (contact, accessibilité, règlement intérieur) : saisie une fois, conservée dans le navigateur, utilisée par tous les projets, absente du fichier JSON d'un projet.
- **Calcul des mentions** (`src/domain/mentions.ts`) : 19 mentions du programme et 8 éléments du syllabus, chacune avec sa source (RNQ V10, Code du travail) et son état (présent, partiel, manquant). Les données du projet priment sur les textes de repli ; rien n'est supposé (lieu des activités inconnu : modalités à préciser).
- **Espace Export, « Programme de formation et syllabus »** : onglets Programme et Syllabus ; progression ; liste des mentions avec sources, cliquable vers le champ à remplir ; champs groupés (certification RNCP ou RS avec ses six éléments) ; aperçu du document avec encadrés roses « À compléter » cliquables.
- **PDF** par l'impression du navigateur : seul le document est imprimé, copyright en pied de chaque page. « Imprimer un brouillon » toujours possible (marquage BROUILLON) ; « Imprimer pour diffusion » seulement quand les 19 mentions sont renseignées.
- **Syllabus** : marche de Bloom de chaque objectif, plan développé, tableau d'alignement objectifs, activités, évaluations et critères, référents.
- **Jamais de verdict de conformité** : « mentions renseignées », « prêt à relire », « la conformité reste appréciée par l'auditeur ».

## Tests
`npm test` : **299 tests, 299 réussis, trois exécutions complètes consécutives**. 19 ajoutés : 9 de domaine (mentions, prérequis, certification, repli, organisme, syllabus, aller-retour JSON) et 10 de bout en bout (liste et sources, clics vers les champs, enregistrement dans le projet, certification, organisme partagé entre deux projets et absent du JSON, 19 sur 19, syllabus, **PDF réel analysé** : un seul document, copyright en pied de chaque page, « À compléter » dans le brouillon, aucun dans le document de diffusion, téléphone sans défilement horizontal). Mutation : rendre le tarif toujours présent fait échouer 5 tests.

## Anomalies trouvées
- **A-43** : ma maquette supposait un lieu « présentiel » pour l'exemple, qui n'en a pas ; l'application ne le suppose pas et affiche « modalités à préciser » (la mention se complète par texte).
- **A-44** : l'application n'a pas encore d'éditeur d'activités : durée, modalités, méthodes et évaluation d'un nouveau projet ne peuvent venir que de textes saisis ; d'où les textes de repli.
- Le style des boutons principaux s'appliquait aux onglets ; corrigé.

## Limites
1. **Pas de fichier Word** : il dépend des exports dans l'application (G2-18).
2. **PDF non balisé** (impression du navigateur) ; pas de contrôle d'accessibilité du PDF.
3. **Non vérifiés** : article R6353-1 (convention de formation), règles CPF et OPCO, exigences propres à chaque financeur.
4. La fiche de l'organisme reste dans un navigateur : elle ne suit pas un projet exporté, ni un changement d'ordinateur.
5. Formateurs et résultats sont des textes libres (pas de structure ni de calcul des indicateurs).
6. Chromium seulement ; lecteur d'écran non testé ; mode sombre non vérifié à l'œil ; aucun utilisateur extérieur ; relecture non indépendante.

## Prochaine action
Essai de l'espace Export par la direction avec les trois PDF d'exemple (valeurs fictives), puis G2-18 (Word et exports dans l'application) ou l'éditeur d'activités.
