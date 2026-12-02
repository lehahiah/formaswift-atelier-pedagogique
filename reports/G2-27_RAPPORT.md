# G2-27 : import d'un référentiel, étape 1

Date : 02/12/2026. Branche `g2/import-referentiel`. Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Importer un référentiel (idée de la direction) qui récupère les verbes d'action, les compétences et les critères. Cadrage par maquette cliquable et quatre questions ; la direction a retenu les options recommandées (DEC-G2-020).

## Réalisé
- Dans l'espace Carte, bouton « Importer un référentiel » : quatre étapes (source, relecture, aperçu, ajouté).
- Extraction locale d'un texte collé : compétences (avec hiérarchie), objectifs (verbe, marche de Bloom, signalement des verbes peu observables ou absents de la liste), critères ; chaque élément montre sa phrase d'origine ; on décoche et on corrige.
- Ajout au projet sans rien modifier ni supprimer ; un seul « Annuler » ; texte collé non conservé ; source en une ligne de la note interne.
- Écran vérifié en clair et en sombre, et sans défilement horizontal sur téléphone (test).

## Tests
`tests/referentiel.test.ts` (15) et `tests/referentiel.browser.test.ts` (5). Mutations : retirer la règle « savoir » fait échouer 2 tests ; faire remonter les enfants à la racine au lieu du plus proche parent retenu fait échouer 1 test (ajouté après que la première version du test ne le détectait pas).

## Anomalies trouvées
- Mon premier test de hiérarchie ne détectait pas la mutation « remonter à la racine » (deux niveaux seulement) : test à trois niveaux ajouté.
- Texte long tronqué dans les champs de relecture, et puce « - » conservée dans la phrase d'origine : corrigés (zones de texte qui s'agrandissent, source sans puce).
- Dans la maquette, « synthétiser » était annoté « Marche 2 » : le verbe n'est pas dans la liste de Bloom de l'application, qui l'indique honnêtement (« absent de la liste »).

## Limites
Texte collé seulement (ni Word ni PDF) ; repérage dépendant de la mise en forme ; aucun essai sur un vrai référentiel RNCP (l'exemple est fictif) ; Chromium seul ; liste de Bloom provisoire ; relecture non indépendante.

## Prochaine action
Essayer avec un vrai passage de référentiel collé par la direction, puis ajuster les règles (formes de codes, intitulés de critères). Ensuite Word (docx) ou PDF selon l'usage réel.

---

# Étape 2 : lecture des PDF et repérage par rubriques (02/12/2026)

## Demande
La direction trouve le copier-coller peu pratique, surtout depuis un tableau, et a collé un extrait réel de la fiche RS7566. Décision DEC-G2-021.

## Constat sur l'extrait réel
Avant : **3 compétences attestées sur 8** reconnues, aucune compétence pour la carte (mes règles ne reconnaissaient que les verbes de la liste de Bloom, et seulement en tête de puce). Après : **8 sur 8** (essai manuel sur l'extrait, non conservé dans le dépôt : texte de tiers).

## Réalisé
- Choix d'un fichier PDF dans l'étape 1 ; lecture dans le navigateur ; texte extrait affiché, modifiable ; nom du référentiel proposé d'après le nom du fichier.
- Reconstruction du texte : lignes recollées en paragraphes, tableaux lus colonne par colonne (module `pdftext`, testé sans navigateur).
- Repérage par rubriques : « Compétences attestées / visées », en-tête de colonne « Compétences », « Critères d'évaluation » avec ou sans deux-points ; finalité « afin de … » écartée de l'objectif ; objectifs sans compétence rangés sous le nœud « Référentiel : nom ».
- Refus clairs : plus de 15 Mo, PDF sans texte, fichier qui n'est pas un PDF. Bibliothèque chargée seulement au choix d'un fichier (testé).

## Tests
`tests/pdftext.test.ts` (7), `tests/referentiel.test.ts` (20), `tests/referentiel-pdf.browser.test.ts` (6, avec de vrais PDF produits par Chromium : fiche, tableau, scan, faux PDF, fichier trop gros, chargement à la demande). Mutation : supprimer le recoupage des lignes aux débuts de colonnes fait échouer 1 test.

## Anomalies trouvées
- Le fichier de travail de pdf.js en `.mjs` était refusé par le serveur de test (type MIME) ; renommé en `.js` pour ne dépendre d'aucun serveur. À vérifier sur le déploiement réel.
- Une cellule dont le texte touche presque la colonne voisine était fusionnée avec elle : corrigé (recoupage aux débuts de colonnes) après un essai sur un vrai PDF.
- Mon test de chargement à la demande cherchait un mot présent dans mon propre code : corrigé.

## Limites
Aucun essai sur un vrai PDF de France Compétences (PDF fictifs seulement) ; mises en page complexes possibles à mal lire ; pas de lecture optique des scans ; PDF protégé non testé faute d'exemple ; Chromium seul ; relecture non indépendante.
