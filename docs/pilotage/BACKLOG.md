# Backlog : après G1

P0 = indispensable au prototype ; P1 = extension V1 ; P2 = avant publication.
**Correspondance de numérotation** (DEC-G1-010) : le brief G1 fait foi. Backlog G0 : G1-05 « comparer options et licences » correspond ici à G1-06 ; la sauvegarde (G1-05 du brief) n'existait pas au backlog G0.

## G1 : clos

| ID | Mission | État | Preuve |
|---|---|---|---|
| G1-01 | Schéma versionné et validation | accepté techniquement | `tests/data-model` (53) |
| G1-02 | Carte éditable, clavier, alternative textuelle, 150 nœuds | accepté techniquement, réserves | `tests/mindmap*.ts` (28), `artifacts/g1-02` |
| G1-03 | DOCX réel | accepté techniquement, **Word non testé** | `tests/exports.test.ts`, `artifacts/g1-03` |
| G1-04 | PDF réel | accepté techniquement, arbitrage direction (DEC-G1-006) | `artifacts/g1-04` |
| G1-05 | Sauvegarde et réversibilité | accepté techniquement, Chromium seul | `tests/persistence.browser.test.ts` (10) |
| G1-06 | Rapport contradictoire, licences, recommandation | produit, **relecture non indépendante** | `reports/` |

Aucune anomalie bloquante ouverte. Anomalies trouvées et corrigées pendant G1 : voir `reports/G1_RELECTURE_CONTRADICTOIRE.md`.

## G2 : propositions (rien n'est lancé)

| ID | Pri. | Mission | Dépendance | Acceptation |
|---|---|---|---|---|
| G2-00 | P0 | Arbitrages de la direction (PDF, écart modèle V0.1, charte) | G1 | décisions consignées. **Fait le 30/11/2026** (formulaire) : DEC-G2-004 à 010 |
| G2-01 | P0 | Compléter le schéma : Variant, Module, PathEdge, Session, Adaptation, SupportAction, Scale, Criterion par objectif, tables de liaison ou équivalent | G2-00 | tests T04, T09, T02 au niveau données. **Accepté techniquement (30/11)** : schéma `atelier-0.2`, migration, 99 tests de données ; lancé sans attendre G2-00 (arbitrages ouverts) : voir `reports/G2-01_RAPPORT.md` |
| G2-02 | P0 | Brancher `validate.ts` et `envelope.ts` sur `schema-mini.ts` (équivalence déjà prouvée en G1 : 18 tests, 8,7 Ko gzip) ; surveiller les imports qui réembarquent le schéma complet | G2-01 | bundle de base ≤ 100 Ko gzip, tests inchangés. **Accepté techniquement (30/11)** : voir `reports/G2-02_RAPPORT.md` |
| G2-03 | P0 | A01 F01 projets, import, sauvegarde en code de production (`src/`) | G2-01 | T08, T14. **Accepté techniquement (30/11)** : application Next.js statique, 18 tests de bout en bout ; voir `reports/G2-03_RAPPORT.md` |
| G2-04 | P0 | A02 F02 carte et granularisation en production | G2-03 | T06, T13, T14. **Accepté techniquement (30/11)** : éditeur de carte dans l'application, 12 tests de bout en bout ; voir `reports/G2-04_RAPPORT.md` |
| G2-05 | P0 | A03 F03 objectifs et grains | G2-04 | T01. **Accepté techniquement (30/11)** : liens explicites, couverture, suggestions, « + Objectif » sur la carte, 27 tests ; voir `reports/G2-05_RAPPORT.md` |
| G2-06 | P0 | Essais d'accessibilité réels : lecteur d'écran (NVDA, VoiceOver), zoom 200 %, contrastes | G2-04 | rapport avec captures et versions |
| G2-07 | P0 | Ouverture des DOCX produits dans Microsoft Word par une personne, en plus de LibreOffice | G1-03 | constat consigné |
| G2-08 | P1 | Persistance dans Firefox et Safari ; essai d'éviction du stockage | G1-05 | rapport par navigateur |
| G2-09 | P1 | Sondage complémentaire React Flow (ou autre) comme rendu au-dessus du modèle ; essai à 500 et 1000 nœuds | G2-04 | comparaison chiffrée |
| G2-10 | P1 | Polices : **Manrope Regular et Bold reçus, licence OFL 1.1 fournie, intégrés aux exports en G1 (30/11)**. **Charte V1.4 appliquée aux exports (30/11).** Reste : validation de la direction, impression, variante italique, charte dans l'interface | charte | exports à la charte |
| G2-11 | P2 | Relecture indépendante (agent distinct ou humain) de G1 et G2 | | rapport de revue |
| G2-12 | P1 | Tableaux d'alignement qui passent à l'échelle : listes bornées **faites en G1 (33 vers 18 pages)**, reste la matrice D07 (anomalie A-09) | G2-01 | T15 : document de 60 activités proportionné |

| G2-13 | P1 | Retirer l'italique des exports (notes, avertissements) : DEC-G2-009 | | aucun italique dans Word et PDF |
| G2-14 | P1 | Étudier l'impression du navigateur comme voie « PDF balisé » (DEC-G2-004) | G2-03 | PDF obtenu, balisage vérifié avec un outil, ou abandon motivé |
| G2-15 | P1 | Fiche projet : mode guidé et mode libre, navigation entre espaces (cahier §2) | G2-04 | T11 préparé. **Accepté techniquement (30/11)** : six espaces, menu à gauche, mode guidé ; voir `reports/G2-15_RAPPORT.md` |
| G2-16 | P1 | Suppression d'une variante, comparaison de variantes (hors G2-01) | G2-03 | T09 complet |

| G2-17 | P1 | Carte de plus de 500 nœuds : virtualisation de l'arbre et de la liste « Déplacer sous » (non testé au-delà de 150) | G2-04 | mesures à 500 et 1000 nœuds |
| G2-18 | P1 | Exports Word et PDF dans l'application. **Étape 1 faite (01/12)** : Word du programme et du syllabus, modèle de document commun à l'aperçu, au PDF et au Word, voir `reports/G2-18_RAPPORT.md`. **Étape 2 faite (01/12)** : dossier de conception concepteur et apprenant avec la carte, Word et PDF, voir `reports/G2-18_RAPPORT.md`. Reste : PDF balisé (G2-14), ouverture dans Microsoft Word (G2-07), carte lisible au-delà de 40 nœuds | G2-05 | lot C |
| G2-19 | P1 | Persistance de l'historique d'annulation ; avertissement d'édition simultanée entre onglets | G2-04 | tests à deux onglets |

| G2-20 | P1 | Essai des « + » et de la carte sur un téléphone réel (portrait et paysage) ; vérifier le seuil du conseil de rotation | G2-04b | constat sur appareil |
| G2-21 | P1 | Carte : panneau du nœud sélectionné, barre d'outils allégée, sélection conservée entre espaces. **Accepté techniquement (30/11)**, voir `reports/G2-21_RAPPORT.md`. Reste : bandeau fixe de couverture, annulation globale en en-tête | G2-15 | maquette `SwzpcNSWeokxMgPx7SNqfc` |

| G2-22 | P1 | **Syllabus et programme de formation**, avec les mentions obligatoires. **Étape 2 faite (01/12)** : fiche de l'offre et de l'organisme, 19 mentions et 8 éléments de syllabus avec sources, document en aperçu, impression ou PDF ; voir `reports/G2-22_RAPPORT.md`. **Word fait (G2-18)**. Reste : modèle de données complet (intervenants nommés structurés, indicateurs calculés), règles CPF et OPCO, article R6353-1 à vérifier | G2-18, G2-01 | Word produit, mentions relues par la direction |
| G2-23 | P1 | Présentation en plateforme, exemples cliquables, conseils contextuels. **Accepté techniquement (01/12)**, voir `reports/G2-23_RAPPORT.md` | G2-21 | maquette `PHtbCcs4xcrjoCEiEVk1KC` |
| G2-24 | P1 | Taxonomie de Bloom interactive pour choisir le verbe d'action. **Accepté techniquement (01/12)**, contenu provisoire à relire, voir `reports/G2-24_RAPPORT.md` | G2-05 | maquette `JkmJPshbaDspeCrUyjjNtn` |
| G2-25 | P1 | **Fait (02/12)**, voir `reports/G2-25_RAPPORT.md` et DEC-G2-024. Enregistrer dans le projet les critères d'un objectif (critère de réussite, conditions, SMART, niveau de Bloom choisi) : champs absents du schéma `atelier-0.2` ; migration à prévoir | G2-24 | critères conservés, exportés, relus |
| G2-26 | P1 | Parcours en bas à droite (liste d'étapes qui se cochent, exemple de chaque étape à tout moment), encart d'ouverture après « Créer le projet », coches dans le menu. **Accepté techniquement (01/12)**, voir `reports/G2-26_RAPPORT.md` | G2-23 | demande de la direction du 01/12 |
| G2-27 | P2 | **Étape 1 faite (02/12)** : texte collé, règles locales, ajout sans remplacement, voir `reports/G2-27_RAPPORT.md` et DEC-G2-020. **Lecture des PDF faite (02/12, DEC-G2-021), puis lecture par cellules (DEC-G2-022) mesurée sur trois vrais documents : exacte sur les deux référentiels Word, 22/26 rattachements sur la fiche RNCP ; REAC du ministère exacts sur deux documents, critères rattachés à leur compétence (DEC-G2-023).** Reste : Word, essai sur un vrai PDF de France Compétences, rattachement à l'indicateur 7. **Import d'un référentiel** (fiche RNCP, REAC, référentiel de certification ou de compétences) qui récupère les verbes d'action, les compétences et les critères, pour préremplir la carte et les objectifs (idée de la direction, lot ultérieur). À cadrer : formats acceptés (PDF, Word, texte), extraction et vérification humaine avant intégration, droits d'usage du texte, rattachement à l'indicateur 7 (adéquation à la certification) et aux mentions de reconnaissance | G2-24, G2-22 | extraction relue par l'utilisateur, rien d'intégré sans validation |
| G2-29 | P0 | « Établi par » (structure et personne) sur chaque document produit. **Accepté techniquement (01/12)**, voir `DEC-G2-019`. Reste : logo FormaSwift en en-tête du Word (voir la décision), logo de la structure | G2-18 | demande de la direction du 01/12 |
| G2-30 | P0 | Corrections rapides de l'audit utilisateur (aide, parcours, vocabulaire, finitions). **Fait (02/12)**, voir `reports/G2-30_RAPPORT.md`. Suite de l'audit : copier vers Word et Google Docs, Export réorganisé, suppressions discrètes, exemple enrichi | audit 02/12 | artefact `71uWXbg975BFi56FkcCCT5` |
| G2-31 | P1 | Versions adaptées à un groupe : référence intacte, version copiée, écarts calculés et justifiés, niveau visé par groupe, documents. **Fait (02/12)**, voir `reports/G2-31_RAPPORT.md` et DEC-G2-025 | G2-28, G2-25 | demande de la direction du 02/12 |
| G2-32 | P1 | Importer un programme ou un syllabus existant (Word, PDF) pour créer la référence (objectifs, plan avec durées, modalités) sans ressaisie. **Fait et fusionné (03/12, PR 9)** | G2-31, G2-27 | idée de la direction du 02/12 |
| G2-33 | P1 | Import d'un programme : réglages sur deux programmes réels (deux colonnes, rubriques, puces, horaires). **Fait et fusionné (03/12, PR 10)** | G2-32 | essai de la direction du 03/12 |
| G2-34 | P2 | Suggérer des modalités d'évaluation selon le niveau visé de l'objectif (Bloom). **Fait et fusionné (03/12, PR 11)**, DEC-G2-027 | G2-25 | idée de la direction du 03/12 |
| G2-35 | P0 | Noyau de données allégé (textes d'aide de Bloom chargés à part, 36,5 Ko gzip au lieu de 39,4) ; test instable de l'import corrigé à la racine. **Fait et fusionné (03/12, PR 12)** | G2-34 | garde de poids verte avec marge |
| G2-36 | P1 | Copier le document ou une partie vers Word, Google Docs ou un champ simple (quatre documents, mentions entre crochets). **Fait (03/12, branche `g2/copier-documents`, non fusionnée)**, DEC-G2-028 | G2-35 | point « ensuite » de l'audit |
| G2-28 | P0 | Éditeur du déroulé : séquences, activités (durée, format, lieu, objectifs), évaluations et critères. **Accepté techniquement (01/12)**, voir `reports/G2-28_RAPPORT.md`. Reste : ressources éditables, critère propre à un objectif, séances, intervenants, parcours alternatifs | G2-22 | demande de la direction du 01/12 |

## Reste du backlog G0 (inchangé)

A01 à D02, Q01 à Q03 : voir le backlog G0 sur le Drive. G1 ne les a pas modifiés.
