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
| G2-18 | P1 | Carte et exports Word, PDF dans l'application (aujourd'hui seulement en essais) | G2-05 | lot C |
| G2-19 | P1 | Persistance de l'historique d'annulation ; avertissement d'édition simultanée entre onglets | G2-04 | tests à deux onglets |

| G2-20 | P1 | Essai des « + » et de la carte sur un téléphone réel (portrait et paysage) ; vérifier le seuil du conseil de rotation | G2-04b | constat sur appareil |
| G2-21 | P1 | Carte : panneau du nœud sélectionné, barre d'outils allégée, sélection conservée entre espaces. **Accepté techniquement (30/11)**, voir `reports/G2-21_RAPPORT.md`. Reste : bandeau fixe de couverture, annulation globale en en-tête | G2-15 | maquette `SwzpcNSWeokxMgPx7SNqfc` |

| G2-22 | P1 | **Syllabus et programme de formation**, avec l'ensemble des éléments obligatoires selon Qualiopi (demande de la direction du 01/12, suite du chantier, facultatif pour l'utilisateur). Prérequis : liste des mentions à vérifier dans les textes officiels (référentiel national qualité, Code du travail) ; champs absents du schéma à ajouter (public, prérequis, durée et modalités, tarif, délais d'accès, accessibilité handicap, contact, évaluation, résultats) ; base d'export Word et PDF de G2-18 | G2-18, G2-01 | documents produits à partir d'un projet, mentions vérifiées une à une, relecture par la direction |
| G2-23 | P1 | Présentation en plateforme, exemples cliquables, conseils contextuels. **Accepté techniquement (01/12)**, voir `reports/G2-23_RAPPORT.md` | G2-21 | maquette `PHtbCcs4xcrjoCEiEVk1KC` |
| G2-24 | P1 | **Taxonomie de Bloom interactive** pour choisir le verbe d'action d'un objectif (demande de la direction du 01/12) : niveaux, verbes cliquables, bulles d'explication pour aider à choisir selon le niveau visé ; reprise et amélioration du prototype fourni par la direction (niveaux, verbes, critères SMART, assistant en étapes). Sources citées à vérifier avant de reprendre des contenus : fiche de l'académie de Lyon (PDF) et page de F. Muller ; textes d'explication rédigés par nous, sources citées. Branchement sur les suggestions de verbes existantes (`adviseObjective`) | G2-05 | maquette d'abord, puis tests ; liste de verbes relue par la direction |

## Reste du backlog G0 (inchangé)

A01 à D02, Q01 à Q03 : voir le backlog G0 sur le Drive. G1 ne les a pas modifiés.
