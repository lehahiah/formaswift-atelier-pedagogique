# Journal

## G2-36 copier le document ou une partie : 03/12/2026 (branche `g2/copier-documents`)
- « Copier le document » dans l'espace Export et « Copier cette partie » à côté de chaque intertitre, pour le programme, le syllabus et les deux dossiers.
- Collage propre dans Word ou Google Docs (vrais titres, listes, tableaux) et en texte simple ailleurs ; mentions absentes entre crochets ; copyright sur le document entier seulement. Décision DEC-G2-028, rapport `reports/G2-36_RAPPORT.md`.

## G2-35 noyau allégé, test instable corrigé : 03/12/2026 (branche `g2/noyau-allege`)
- Textes d'aide de la taxonomie de Bloom sortis du noyau (`bloomGuide.ts`) : noyau à 36,5 Ko gzip au lieu de 39,4 ; garde de poids renforcée.
- Accueil : après un import ou une duplication, la liste des projets est à jour avant le message (cause d'un test instable). Rapport `reports/G2-35_RAPPORT.md`.

## G2-34 modalités d'évaluation selon le niveau visé : 03/12/2026 (branche `g2/modalites-evaluation`)
- Sous chaque évaluation : modalités proposées selon le niveau de Bloom des objectifs jugés, plusieurs choix en un clic, modalité libre.
- Conseil non bloquant quand la modalité reste sous le niveau (Remplacer, Ajouter, Garder) ; écart rappelé dans les Contrôles.
- Mention « Modalités d'évaluation » du programme proposée d'après les évaluations ; modalités dans le programme et le dossier concepteur. Décision DEC-G2-027, rapport `reports/G2-34_RAPPORT.md`.

## G2-33 import d'un programme réglé sur deux programmes réels : 03/12/2026 (branche `g2/import-programme-reels`)
- PDF sur deux colonnes lus colonne par colonne ; rubriques en capitales, inconnues ou sur deux lignes ; puces « ● » et « › » ; horaires ignorés ; programme détaillé préféré au résumé.
- Banc d'essai `scripts/banc-programme.mts` (documents de tiers jamais versionnés). Rapport `reports/G2-33_RAPPORT.md`.

## G2-32 créer un projet à partir d'un programme existant : 03/12/2026 (branche `g2/import-programme`)
- Accueil : « Partir de zéro » ou « J'ai déjà un programme ou un syllabus » (PDF, Word, texte collé).
- Relecture sur une page avant création : objectifs, plan avec formats et durées, mentions ; rien d'inventé, écart à la durée annoncée montré.
- Projet créé comme version de référence ; encart « Votre projet est prêt » qui propose d'adapter pour un groupe. Décision DEC-G2-026, rapport `reports/G2-32_RAPPORT.md`.

## G2-31 versions adaptées à un groupe : 02/12/2026 (branche `g2/versions-groupe`)
- « + Adapter pour un groupe » crée une version à partir de la référence (analyse des besoins en texte libre) ; la référence reste intacte.
- Panneau « Adaptation au groupe » : durée comparée, niveau visé par objectif, écarts calculés (ordre, durées, activités, formats, lieux, évaluations, niveau) avec leur justification.
- Parcours simplifié et guidé (consigne de la direction) : création en un clic, trois étapes qui se cochent, raisons proposées en un clic, facultatif replié.
- Documents : mention « Version adaptée » partout ; section « Adaptations au groupe » dans le syllabus et le dossier concepteur. Duplication de variante réparée. Décision DEC-G2-025, rapport `reports/G2-31_RAPPORT.md`.

## G2-30 corrections rapides de l'audit utilisateur : 02/12/2026 (branche `g2/ergonomie-rapide`)
- Bouton « Aide et contact » partout (colonne de gauche, barre du téléphone, en-tête de projet) : aide de l'espace courant, exemple, contact FormaSwift.
- Panneau du parcours réduit dès qu'on change d'espace ; vocabulaire courant (sauvegarde, image, compétence) ; texte « prochains lots » retiré ; listes non tronquées. Rapport `reports/G2-30_RAPPORT.md`.

## G2-25 précisions d'un objectif : 02/12/2026 (branche `g2/criteres-objectif`)
- Chaque objectif enregistre ses conditions, son critère de réussite, son niveau de Bloom (proposé ou choisi) et une vérification SMART cochée par le concepteur, avec les constats de l'atelier ; phrase complète en aperçu ; critère d'évaluation créé sur demande.
- Syllabus, dossier concepteur et dossier apprenant reprennent ces précisions ; programme public inchangé. Quatre champs facultatifs dans le schéma (projets anciens relus tels quels). Décision DEC-G2-024, rapport `reports/G2-25_RAPPORT.md`.

## G2-27 étape 5 : REAC du ministère du Travail : 02/12/2026 (branche `g2/reac`)
- REAC reconnus : liste des activités types (carte) et des compétences (objectifs rattachés), compétences transversales, fiches compétence et leurs critères de performance ; sommaire, savoir-faire, glossaire ignorés.
- Critères rattachés à leur compétence : une évaluation par compétence, reliée à son objectif, créée à l'import ; la compétence est affichée à la relecture.
- Mesure : REAC ECM et CCGO exacts (7/7 et 12/12 objectifs ; critères de chaque fiche identiques au document). Référentiels Word inchangés. Décision DEC-G2-023.

## G2-27 étape 4 : lecture des PDF d'après leurs cellules : 02/12/2026 (branche `g2/pdf-grille`)
- Les tableaux des PDF exportés de Word ou d'Acrobat sont lus d'après leurs cellules (rectangles de découpe relevés par pdf.js) ; repli sur les gouttières sinon ; l'écran indique la méthode.
- Nettoyage : pieds et en-têtes répétés, cellules coupées par la page recollées, en-têtes de colonnes reportés par position, codes et changements de compétence qui ouvrent un paragraphe.
- Règles : « Activité 1. », en-têtes mal orthographiés, consignes d'épreuve écartées, listes de puces d'une compétence, blocs RNCP et rattachement des compétences.
- Mesure sur trois vrais documents de la direction : VFR 12/12 et 12/12, RRH 24/24 et 26/26 (aucune tâche, aucun fragment de critère), fiche RNCP 4/4 blocs et 26/26 compétences (23 rattachées). Décision DEC-G2-022 ; banc `scripts/banc-referentiel.mts`.

## G2-27 import d'un référentiel, étape 1 : 02/12/2026 (branche `g2/import-referentiel`)
- Bouton « Importer un référentiel » (espace Carte) : texte collé, repérage local des compétences, verbes d'action et critères, relecture (on décoche, on corrige), aperçu, ajout sans rien remplacer, un seul « Annuler ».
- Modèle `src/domain/referentiel.ts` ; composant `ReferentielImport` ; texte collé non conservé, source en une ligne de la note interne. Décision DEC-G2-020, rapport `reports/G2-27_RAPPORT.md`, maquette `5ni6CyYhLcE75junsnhgX4`.
- Tests : 15 sur le modèle et 5 de bout en bout, avec contrôle par mutation.
- **Étape 2 (même journée)** : lecture des **PDF** (pdf.js dans le navigateur, texte extrait montré et modifiable avant l'analyse, tableaux lus colonne par colonne) et repérage par rubriques (« Compétences attestées », « Critères d'évaluation ») rendu nécessaire par un vrai extrait de fiche RS : 3 compétences sur 8 reconnues avant, 8 sur 8 après. Dépendance `pdfjs-dist` (Apache-2.0). Décision DEC-G2-021.
- **Étape 3 : essai sur un vrai référentiel de la direction** (PDF de 9 pages, tableau à quatre colonnes) : colonnes repérées par gouttières, en-têtes reportés d'une page à l'autre, règles de référentiel d'activités. 2 critères trouvés au départ, **33** à l'arrivée ; 12 éléments pour la carte, 23 objectifs (dont 12 tâches d'évaluation à décocher). Test de poids ramené au premier chargement. Voir `reports/G2-27_RAPPORT.md`.
- Fusionné dans `main` avant cette étape : G2-29 « Établi par » (demande de fusion n° 4).

## G2-29 « Établi par » : 01/12/2026 (branche `g2/etabli-par`)
- Demande de la direction : que chaque PDF (et Word) porte le nom de la structure et de la personne qui l'ont réalisé, pour ne pas le confondre avec un programme FormaSwift.
- Fiche de l'organisme : deux champs ajoutés, `name` et `author` (carte « Établi par » de l'espace Export, saisie une fois pour tous les projets, hors JSON du projet).
- Les quatre documents (programme, syllabus, dossier concepteur, dossier apprenant) : ligne « Établi par : structure, personne » sous le titre ; Word : page de garde et en-tête de chaque page ; PDF : en haut de chaque page imprimée. Fiche vide : encadrés « À compléter » cliquables.
- Le programme « pour diffusion » exige désormais la structure et la personne, en plus des 19 mentions (la liste des 19 mentions est inchangée).
- Tests : 3 sur le modèle, 1 sur le Word, 3 de bout en bout (dont PDF réellement imprimé, au moins deux pages, mention sur chacune). Décision DEC-G2-019.

## G2-18 étape 2 : 01/12/2026 (branche `g2/dossier-conception`)
- **Dossier de conception pédagogique** dans l'espace Export, en deux versions (concepteur, apprenant), avec la **carte des compétences** et sa version textuelle équivalente. Aperçu, Word (carte en image PNG avec texte alternatif, page de garde, copyright en pied de page) et PDF par impression.
- Même instantané que les autres exports (`buildSnapshot`) ; nouveau modèle `src/domain/dossier.ts` en blocs, bloc `map` ajouté au modèle de document ; `programmeDocx.ts` gère les quatre documents.
- Version apprenant : ni note interne, ni alertes de conception, ni couverture (T12). Carte dessinée dans le navigateur avec Manrope incorporée au SVG avant rasterisation.
- Tests : `tests/dossier.test.ts` (10, dont rendu LibreOffice) et `tests/dossier.browser.test.ts` (6). Exemples fictifs dans `reports/exemples/`. Décision DEC-G2-018, rapport `reports/G2-18_RAPPORT.md` (étape 2).
- Correction de rédaction : G2-28 et G2-18 étape 1 sont fusionnés dans `main` (demande de fusion n° 2).

## G2-04b : 30/11/2026 (branche `g2/carte-plus`)
- Demandes de la direction : petits « + » sur la carte (parent au-dessus, enfant, frère après) et conseil de rotation sur téléphone en portrait. `insertParent`, `addSiblingAfter`, `mapGeometry` ; carte graphique interactive avec saisie sur la carte ; touche P ; Maj+A insère après le nœud. 216 tests. Voir `reports/G2-04b_RAPPORT.md`.

## G2-04 : 30/11/2026 (branche `g2/carte`)
- Carte des compétences en production : modèle et rendu SVG déplacés dans `src/domain/mindmap` ; éditeur `MindMapEditor` dans la fiche projet (arbre ARIA au clavier, barre d'actions, liste « Déplacer sous », carte graphique SVG, version textuelle équivalente, export SVG de la carte et d'une branche).
- Historique annuler et rétablir (100 étapes, en mémoire) qui ne défait jamais la fiche ; enregistrement différé (une rafale d'opérations donne une sauvegarde) ; ajout puis saisie de l'intitulé = une seule annulation.
- Construction unique de l'application avant tous les tests de bout en bout (`vitest.config.ts`, `tests/global-build.ts`). 200 tests.

## G2-18 étape 1 : 01/12/2026 (branche `g2/export-word`)
- Export Word du programme et du syllabus (brouillon ou diffusion), généré dans le navigateur, bibliothèque chargée au clic ; modèle de document commun à l'aperçu, au PDF et au Word ; charte V1.4 dans le fichier ; polices Manrope copiées dans `public/fonts/`.
- 334 tests. Rapport `reports/G2-18_RAPPORT.md`, décision DEC-G2-017. Exemples dans `reports/exemples/`.

## G2-28 : 01/12/2026 (branche `g2/activites`)
- Espace Activités : séquences, activités (durée, format, lieu, objectifs), évaluations et critères, résumé en direct (durée, modalités, formats, couverture, mentions du programme). Champ `format` facultatif sur l'activité. Méthodes du programme tirées des formats.
- 317 tests (10 de plus que 307, hors adaptations). Rapport `reports/G2-28_RAPPORT.md`, décision DEC-G2-016.

## G2-22 : 01/12/2026 (branche `g2/programme`)
- Programme de formation et syllabus : fiche de l'offre (`project.offer`, additif), fiche de l'organisme (saisie une fois, dans le navigateur), 19 mentions et 8 éléments de syllabus avec sources, aperçu du document, impression ou PDF (brouillon ou diffusion). Pas de Word (G2-18).
- 299 tests (19 de plus). Rapport `reports/G2-22_RAPPORT.md`, décision DEC-G2-015. Exemples PDF dans `reports/exemples/` (valeurs fictives).

## G2-26 : 01/12/2026 (branche `g2/parcours`)
- Parcours en bas à droite dans tous les espaces : pastille réduite, panneau d'étapes cochées et barrées, étape suivante en évidence, « Continuer », exemple de chaque étape, « Masquer le parcours ». S'ouvre une fois après « Créer le projet ». Coches dans le menu. « Pas encore » à la place de « 0 sur 0 » sur un projet vide.
- Branche issue de `g2/syllabus` (qui contient la liste des mentions du programme, G2-22 étape 1). 280 tests. Rapport `reports/G2-26_RAPPORT.md`.

## G2-24 : 01/12/2026 (branche `g2/bloom`)
- Taxonomie de Bloom interactive : six marches, 42 verbes avec bulles et fiche, aide au choix, verbe personnalisé, phrase de l'objectif ; bouton dans le formulaire et le détail des objectifs ; marche affichée sur chaque objectif.
- 276 tests (16 de plus). Rapport `reports/G2-24_RAPPORT.md`, décision DEC-G2-014. Contenu provisoire à relire.

## G2-23 : 01/12/2026 (branche `g2/plateforme`)
- Présentation en plateforme (barre latérale, menu des espaces dans la barre latérale, récents, conseils), accueil retravaillé avec exemples cliquables, touches ludiques discrètes. Dépendance de développement `@types/react-dom`.
- 260 tests (5 de plus). Rapport `reports/G2-23_RAPPORT.md`, décision DEC-G2-013.

## G2-21 : 30/11/2026 (branche `g2/carte-panneau`)
- Carte : barre du haut réduite à trois boutons, panneau « Nœud sélectionné » (actions groupées), carte large à gauche, sélection conservée entre espaces.
- 255 tests (4 de plus). Rapport `reports/G2-21_RAPPORT.md`.

## G2-15 : 30/11/2026 (branche `g2/navigation`)
- Page projet en six espaces (fragment d'URL), menu à gauche, barre d'onglets sur téléphone, vue d'ensemble avec jauges et « À regarder », mode guidé facultatif, objectifs repliables et onglet Grains.
- 251 tests (8 de plus, 35 adaptés). Rapport `reports/G2-15_RAPPORT.md`, décision DEC-G2-012.

## G2-05 : 30/11/2026 (branche `g2/objectifs`)
- Objectifs et grains en production : liens explicites aux compétences, couverture prévue, durée indicative de grain (jamais additionnée), suppression avec aperçu et détachement, suggestions explicables et facultatives, alertes non bloquantes.
- « + Objectif » sur la carte (bouton, touche O, barre d'actions) ; historique commun carte et objectifs.
- 243 tests (27 de plus). Rapport `reports/G2-05_RAPPORT.md`.

## G2-03 : 30/11/2026 (branche `g2/production`)
- Décisions de la direction (formulaire du 30/11) consignées : DEC-G2-004 à 010. Schéma complet supprimé ; messages d'erreur en français ; domaine déplacé dans `src/domain`, stockage dans `src/storage`.
- Application Next.js 16.4.6 en export statique : accueil (nouveau projet, reprise, exemple, import, export, duplication, suppression annulable) et fiche projet (édition avec enregistrement automatique, synthèse, contrôles, export, copie). Charte V1.4, Manrope embarquée, aucune requête externe.
- Domaine : création de projet, duplication avec remappage de tous les identifiants, synthèse. Stockage : suppression annulable, restauration, demande de persistance.
- 18 tests de bout en bout (Chromium), 10 tests de domaine ; gardes d'indépendance du domaine. Nom de fichier d'export sans accents (voir K20).

## G2-02 : 30/11/2026 (branche `g2/zod-mini`)
- `schema.ts` réexporte `zod/mini` ; `schema-full.ts` (Zod complet) devient la référence de test. Aucun test existant modifié (152 verts). Messages et chemins d'erreur identiques (21 comparaisons).
- Garde `tests/bundle.test.ts` (bundles réels esbuild, aucun module `zod/v4/classic`, plafonds). Carte mentale : 98 Ko gzip vers 14 Ko ; persistance 97 vers 15 ; noyau 17 Ko. 175 tests.

## G2-01 : 30/11/2026 (branche `g2/schema-complet`)
- Schéma `atelier-0.2` : variantes, modules, parcours alternatifs (`PathEdge`), sessions, interventions, accompagnement, adaptations, plans FOAD et AFEST, échelles, `AssessmentLink` explicite. Migration depuis `atelier-0.1` (somme de contrôle vérifiée avant) et depuis la fixture.
- Calculs par variante : durée par chemin, couverture, modalités (lieu, synchronisation, situation, P/S/A), charge des intervenants. Duplication de variante avec remappage. Contrôles OM01, OM04, OM08, A06, A10.
- Exports : intervalle de durée et tableau des parcours pour les variantes à alternatives.
- 152 tests. Décisions DEC-G2-001 à 003. Spécification `docs/specifications/SCHEMA_ATELIER_0.2.md`.

## G1 : 30/11/2026
- Dépôt privé `formaswift-atelier-pedagogique` créé par la direction, structure initiale poussée sur `main`, travail sur `g1/faisabilite`.
- Lecture du Drive (10 documents de pilotage, 7 spécifications, fixture T01). Aucune modification des originaux.
- G1-01 : schéma Zod `atelier-0.1`, validateurs (unicité, références, cycles), calculs sur occurrences, migration depuis `fixture-0.1`, enveloppe JSON avec somme de contrôle, instantané commun.
- G1-02 : modèle de carte, arbre ARIA clavier, SVG, sous-cartes. Deux défauts trouvés par les tests puis corrigés : ordre des enfants remontés, dépliage déséquilibré des sous-cartes ; libellés illisibles corrigés par retour à la ligne.
- G1-03 : export DOCX. G1-04 : export PDF (Chromium et react-pdf).
- G1-05 : persistance IndexedDB avec révision précédente.
- K15 : génération DOCX et PDF dans le navigateur prouvée.
- G1-06 : rapport de faisabilité, relecture contradictoire, registre des dépendances, décisions DEC-G1-001 à 010.
- Manrope Regular et Bold (OFL 1.1) fournis par la direction : intégrés dans `assets/fonts/manrope/` avec la licence, utilisés dans le Word (polices intégrées au fichier), le PDF Chromium et le PDF react-pdf (césure automatique désactivée). Contrôle visuel des premières pages.
- Charte graphique FormaSwift V1.4 (skill `formaswift-charte`) appliquée : palette (turquoise profond pour le texte et les en-têtes, anthracite #2F3E46, rose #F497AB en barre seulement), logo horizontal officiel, tailles de titres, marges de 17 mm, carte aux couleurs de la charte. Les polices du dépôt sont identiques (MD5) à celles de la charte. Le build navigateur a cassé un instant (module Node importé côté client) : détecté par les tests, corrigé.
- Page de garde ajoutée aux trois exports (couverture « pédagogie » de la charte, fond officiel). Anomalie A-09 en partie corrigée (listes bornées, 33 vers 18 pages). Durées avec espaces insécables. Pied de page PDF par marges CSS (la couverture n'en a pas).
- `zod/mini` : variante du schéma complet et 18 tests d'équivalence (mêmes verdicts que `zod`) ; bundle 463 Ko vers 25,6 Ko. Dépendance cachée corrigée (`version.ts`).
- Aucun déploiement, aucune publication.
