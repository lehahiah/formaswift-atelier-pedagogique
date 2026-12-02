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

---

# Étape 4 : lecture par cellules, essai sur trois vrais documents (02/12/2026)

## Documents d'essai (non versionnés, documents de tiers)
1. Référentiel « VFR » (juriste) : Word pour Microsoft 365, 9 pages, tableau à 4 colonnes.
2. Référentiel « RRH » (responsable des ressources humaines, niveau 6) : Acrobat PDFMaker, 15 pages, tableau à 4 colonnes, pied de page répété.
3. Fiche RNCP39108 (Product builder no-code) : imprimée depuis Chrome, 8 pages, rubriques et blocs de compétences, pas de critères (normal pour une fiche publique).

## Mesure (attendu établi en relevant les codes A et C du document)
| Document | Carte | Objectifs | Critères | Remarque |
|---|---|---|---|---|
| VFR, étape 3 | 12 (une ligne fusionnée) | 23 (11 compétences sur 12 + 12 tâches) | 33 (4 fragments) | |
| **VFR, étape 4** | **12 / 12** | **12 / 12**, aucune tâche | **44**, aucun fragment | lu par cellules |
| RRH, première lecture | 17 | 28 | 108 | |
| **RRH, étape 4** | **24 / 24** (5 activités, 19 sous-activités) | **26 / 26**, aucune tâche | **120**, 1 critère court (vrai critère) | lu par cellules |
| Fiche RNCP, première lecture | 1 | 26 (non rattachées) | 0 | |
| **Fiche RNCP, étape 4** | **4 / 4 blocs** | **26 / 26**, 23 rattachées à leur bloc | 0 (normal) | lue par gouttières (pas de cellules) |

Les deux critères les plus longs du RRH (338 et 519 caractères) ont été relus : ce sont des critères uniques (énumérations), pas des fusions. Le comptage exact des critères attendus n'a pas été fait (pas de numérotation dans les documents) : seuls les fragments et les fusions ont été recherchés.

## Comparaison avec l'outil de référence de la skill PDF
pdfplumber (Python) découpe le tableau du VFR en morceaux incohérents ; il n'est pas utilisable dans l'application (navigateur, sans serveur) mais a servi d'étalon.

## Ce qui reste
- Fiche RNCP : 3 compétences sur 26 ne sont pas rattachées à leur bloc (la colonne étroite « Modalités » y est mêlée au texte ; sans cellules, la séparation n'est faite que sur une page sur deux).
- Lecture par gouttières (PDF sans cellules) moins bonne que par cellules : sur le RRH, 16 objectifs sur 26 sans les cellules.
- Pas de lecture optique des scans.

## Tests
`tests/pdfcells.test.ts` (5 : relevé des rectangles, matrice, chemin sans découpe, PDF fabriqué à cellules lu juste, preuve qu'à 3 points d'écart les cellules changent le résultat), `tests/pdftext.test.ts` (12), `tests/referentiel.test.ts` (32), `tests/referentiel-pdf.browser.test.ts` (8, dont le PDF fabriqué « comme Word » et l'indication à l'écran). Générateur de PDF de test : `tests/pdf-fixture.ts`. Mutations vérifiées : recollage entre pages, pieds de page, consigne d'épreuve, boîtes de cellules, doublons par préfixe, puces de liste (chacune fait échouer au moins un test).

## Anomalies trouvées en route
- Une limite de ligne prise sur une autre colonne (cellule fusionnée « Activité 5 ») coupait une compétence : limites prises colonne par colonne.
- Les petits rectangles d'une ligne de texte coupaient les critères en morceaux : exclus des limites.
- Mémoire des en-têtes remise à zéro quand le nombre de colonnes variait d'une page à l'autre : colonnes repérées par leur position.
- « Blocs de compétences » pris pour un bloc : un numéro est exigé.
- Trois de mes tests étaient mal conçus (colonnes pas assez serrées, cellule coupée au mauvais endroit, deux mutations qui ne compilaient pas) : corrigés.

---

# Étape 5 : REAC du ministère du Travail (02/12/2026, branche `g2/reac`)

## Documents d'essai (non versionnés)
4. REAC « ECM » (employé commercial en magasin, 2014) : Aspose.Words, 28 pages, sans tableau de cellules.
5. REAC et référentiel d'évaluation « CCGO » (chef de chantier gros œuvre, 2024) : Word puis Ghostscript, 66 pages.

## Mesure (attendu : compétences de la liste des activités types ; critères comptés phrase par phrase dans chaque fiche)
| Document | Carte | Objectifs | Critères par compétence |
|---|---|---|---|
| ECM avant | 0 | 7, aucun rattaché | 103 en vrac (glossaire et mentions compris) |
| **ECM après** | **3** (2 activités types + transversales) | **7 / 7**, tous rattachés | **6, 6, 4, 5, 4** = exact ; 3 et 5 pour les transversales ; aucun critère hors compétence |
| CCGO avant | 0 | 15, aucun rattaché | 268 en vrac |
| **CCGO après** | **4** (3 activités types + transversales) | **12 / 12**, tous rattachés | **6, 5, 7, 5, 6, 6, 5, 5, 5** = exact ; 4, 8, 4 pour les transversales |
| Référentiels Word et fiche RNCP | inchangés | inchangés (RNCP : 22 / 26 rattachées au lieu de 23) | VFR 44, RRH 120, aucun fragment |

## Anomalies trouvées en route
- « Accueillir, orienter… » : la virgule collée au verbe interrompait la liste ; ponctuation ignorée.
- Le glossaire (« Critère de performance : … ») ouvrait une liste de critères ; ignoré.
- Les critères des compétences transversales allaient à la dernière compétence ; leur fiche est maintenant reconnue.
- Des critères d'une phrase, sans point, étaient recollés ; une ligne courte suivie d'une majuscule termine un paragraphe.
- Mon comptage de référence comptait les lignes et non les critères (phrases sur deux lignes) : recompté phrase par phrase.

## Tests
`tests/referentiel.test.ts` : 5 de plus (REAC fictif complet : carte, objectifs rattachés, critères par compétence et une phrase par critère, glossaire, évaluation par compétence dans le projet, critère Word de deux phrases intact) ; `tests/referentiel-pdf.browser.test.ts` : REAC fictif imprimé en PDF, de l'import jusqu'aux évaluations du projet. Mutations : six règles désactivées tour à tour, chacune détectée.
