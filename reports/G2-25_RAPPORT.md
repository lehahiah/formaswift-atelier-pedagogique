# G2-25 : précisions d'un objectif

Date : 02/12/2026. Branche `g2/criteres-objectif`. Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Enregistrer dans le projet ce que l'atelier ne gardait pas : conditions, critère de réussite, niveau de Bloom choisi, vérification SMART. Cadrage par maquette et quatre questions ; options recommandées retenues (DEC-G2-024).

## Réalisé
- Fiche dépliée de chaque objectif : niveau de Bloom (six boutons), conditions, critère de réussite, vérification SMART cochée par le concepteur avec les constats de l'atelier, phrase complète en aperçu, bouton « Créer le critère d'évaluation correspondant ».
- Niveau choisi dans la taxonomie enregistré avec l'intitulé (aussi pour un nouvel objectif) ; badge de niveau dans la liste.
- Documents : syllabus, dossier concepteur (bilan SMART), dossier apprenant ; programme public inchangé.
- Schéma : quatre champs facultatifs ; validation (niveau de 1 à 6) ; projets antérieurs relus sans changement.

## Tests
`tests/objective-details.test.ts` (12 : enregistrement, retrait des champs vides, refus d'un niveau hors bornes, relecture d'un projet ancien et nouveau, niveau choisi ou déduit, constats SMART sans jugement, bilan, critère d'évaluation créé ou ajouté, doublon refusé, syllabus, programme inchangé, dossiers) ; `tests/objective-details.browser.test.ts` (5 : saisie, enregistrement, rechargement, constats, critère d'évaluation, niveau depuis la taxonomie, syllabus en Word). Mutations : retrait des cases décochées, refus des doublons, non-jugement de « atteignable » : chacune détectée.

## Anomalies trouvées
- Deux de mes tests étaient mal ciblés (deux boutons « Choisir un verbe » à l'écran ; apostrophe encodée dans le Word) : corrigés, le produit était juste.
- Le syllabus compte désormais trois tableaux : trois tests (Word, aperçu, déroulé) attendaient l'ancien nombre ou lisaient le « premier tableau » ; mis à jour. J'avais poussé avant la fin de la suite complète : erreur de méthode, corrigée.
- **Garde-fou de poids** : le noyau de données dépassait de 166 octets son plafond (40 Ko gzip). Plutôt que de relever le plafond, la lecture des PDF et l'import de référentiel sont sortis du noyau (importés directement par l'écran d'import) : le noyau redescend à 34,6 Ko.

## Limites
Pas de contrôle de la qualité du texte saisi ; non relié à l'import d'un référentiel ; Chromium seul ; relecture non indépendante.
