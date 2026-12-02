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

---

# Étape 3 : essai sur un vrai référentiel de la direction (02/12/2026)

## Fichier d'essai
`Référentiels_VFR.pdf` fourni par la direction : 9 pages en paysage, tableau à quatre colonnes (activités, compétences, modalités d'évaluation, critères d'évaluation), 3 activités, 11 compétences. **Le fichier n'est pas dans le dépôt** (document de tiers) ; l'essai a été fait par un banc local et dans l'application.

## Résultats successifs (même fichier)
| État | Carte (activités) | Objectifs | Critères |
|---|---|---|---|
| Première lecture (débuts de colonnes) | 10 (compétences en titres) | 7 (tâches mélangées) | 2 |
| Après gouttières, en-têtes reportés, règles d'activités | **12** (3 activités + 9 sous-activités) | **23** dont 11 compétences C1.1 à C3.x | **33** |

Comparaison avec l'outil de référence de la skill PDF (pdfplumber) sur les pages 2 et 3 : il découpe le tableau en morceaux incohérents (12 lignes sur 6 colonnes, puis des blocs d'une colonne) ; la lecture colonne par colonne de l'application est plus propre.

## Réalisé
- Colonnes repérées par leurs **gouttières** (bandes blanches verticales) et non plus par les débuts de colonnes ; recoupage des lignes serrées ; intitulés en capitales ignorés pour ce calcul ; jeu de colonnes conservé d'une page à l'autre quand une colonne est vide ; **en-têtes de colonnes reportés** sur les pages qui ne les répètent pas.
- Règles de repérage pour un référentiel d'activités : « Activité N° k » et « Ak.j » dans la carte (rattachées par leur numéro) ; « Ck.j Verbe … » en objectifs rattachés à leur activité ; colonne « Modalités d'évaluation » ignorée ; colonne « Critères » lue paragraphe par paragraphe.
- Garde-fou de poids : le test mesure désormais le premier chargement (268 Ko gzip, limite de 400 Ko inchangée) ; Word (72 Ko) et pdf.js (134 Ko) sont comptés à part, chargés au clic seulement.

## Ce qui reste imparfait sur ce fichier (à relire à l'import)
1. **Une ligne fusionnée** : « C2.4 Coordonner une équipe » est collée à son activité dans un nœud de la carte (la compétence correspondante manque donc dans les objectifs : 11 trouvées sur 12).
2. **Environ 12 objectifs sont en réalité des tâches d'évaluation** (« Rédiger un courrier… », « Proposer une méthodologie… ») qui ont échappé à l'exclusion de la colonne des modalités sur certaines pages ; la relecture permet de les décocher.
3. **Quelques critères sont des fragments** de phrase coupée par un changement de page (« D'archivage à destination des acteurs internes »).
4. Les « 1. 2. 3. » d'une liste dans une cellule restent bien recollés avec leur texte.

## Tests ajoutés
`pdftext` : tableau à quatre colonnes serrées sur deux pages (colonne vide sur la seconde, en-têtes reportés) avec mutation vérifiée ; `referentiel` : référentiel d'activités fictif de même structure (4 tests).

## Prochaine action
Corriger les points 1 à 3 en s'appuyant sur ce fichier, puis essayer d'autres référentiels (fiche RNCP, REAC de titre professionnel) pour ne pas régler les règles sur un seul document.
