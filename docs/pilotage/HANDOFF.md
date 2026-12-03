# Transmission : G1 clos, G2-01 réalisé

## À lire d'abord
1. `AGENTS.md`. 2. `reports/G1_RAPPORT_FAISABILITE.md`. 3. `reports/G1_RELECTURE_CONTRADICTOIRE.md`. 4. `docs/pilotage/BACKLOG.md` (section G2). 5. `docs/decisions/`.

## État réel
- **G2-04b (30/11)** : petits « + » sur la carte (parent, enfant, frère), saisie sur la carte, conseil de rotation sur téléphone. 216 tests. Branche `g2/carte-plus`. Voir `reports/G2-04b_RAPPORT.md`.
- **G2-04 (30/11)** : carte des compétences en production (éditeur dans la fiche projet : arbre au clavier, boutons, déplacement par liste, SVG, version textuelle, annuler et rétablir). 216 tests (dont 12 de bout en bout pour la carte). Branche `g2/carte` (issue de `g2/production`). Voir `reports/G2-04_RAPPORT.md`.
- **G2-03 (30/11)** : premier code de production. Application Next.js 16.4.6 en export statique (`src/app`), domaine `src/domain`, stockage `src/storage` ; création, reprise, import, export, duplication et suppression annulable de projets ; 216 tests (dont 18 de bout en bout). Branche `g2/production` (issue de `g2/zod-mini`). Voir `reports/G2-03_RAPPORT.md`. **Décisions de la direction du 30/11 consignées (DEC-G2-004 à 010).**
- **G2-02 (30/11)** : validateurs et enveloppe sur `zod/mini`, garde de poids automatique. Branche `g2/zod-mini` (issue de `g2/schema-complet`), 216 tests. Voir `reports/G2-02_RAPPORT.md`.
- **G2-01 (30/11)** : schéma `atelier-0.2` (variantes, parcours, sessions, interventions, accompagnement, plans FOAD et AFEST, liens d'évaluation explicites), migration depuis 0.1, calculs par variante, duplication de variante. Branche `g2/schema-complet` (issue de `g1/faisabilite`), 216 tests. Voir `reports/G2-01_RAPPORT.md` et `docs/specifications/SCHEMA_ATELIER_0.2.md`. **Lancé sans que G2-00 (arbitrages) soit levé.**
- Dépôt privé `lehahiah/formaswift-atelier-pedagogique`. `main` : structure initiale. Travail G1 : branche `g1/faisabilite`. **Aucune pull request créée, aucun déploiement, aucune publication.**
- G1-01 à G1-05 : accepté techniquement avec réserves (voir rapport). G1-06 : rapport produit, **relecture non indépendante**.
- 216 tests, 216 réussis (`npm test`). Aucune anomalie bloquante ouverte.
- Aucun code de production : `src/` est vide. Les spikes sont jetables.

## Fichiers produits
`spikes/` (cinq essais), `tests/`, `scripts/`, `artifacts/` (DOCX, PDF, SVG, PNG, JSON), `reports/`, `docs/`, `references/`, `fixtures/T01_fixture.json` (reconstruction).

## Tests non exécutés ou limités
Microsoft Word, lecteur d'écran, Firefox, Safari, PDF/UA, test novice (T11), chemins alternatifs (T04), variantes (T09), hybride et AFEST (T02, T03), cartes de plus de 150 nœuds, relecture indépendante.

## Points qui exigent un arbitrage de la direction
> **Mise à jour 30/11** : les points 1 à 4 ci-dessous sont tranchés (DEC-G2-004 à 008). Aucun arbitrage n'est ouvert.

1. **PDF** (DEC-G1-006) : confidentialité sans serveur (react-pdf, non balisé) contre PDF balisé (Chromium serveur) ; impression navigateur non testée.
2. **Écart au modèle V0.1** (DEC-G1-003) : liens en tableaux d'identifiants, `ActivityAssessment` réduit.
3. **Charte V1.4** : appliquée aux exports (palette, Manrope, logo, barre rose). Elle est marquée « prototype à valider » : confirmer, ainsi que l'impression (CMJN, taille minimale du logo) et l'absence d'italique.
4. **Fixture Drive** : l'original est incohérent avec le modèle (voir relecture) ; faut-il la corriger côté Drive ?

## Prochaine action concrète
**Mise à jour 02/12 (soir)** : G2-30 (corrections de l'audit) sur `g2/ergonomie-rapide` et G2-31 (versions adaptées, DEC-G2-025) sur `g2/versions-groupe`, qui contient G2-30 ; ni l'une ni l'autre n'est fusionnée. Suite proposée : G2-32, import d'un programme ou d'un syllabus existant pour créer la référence (maquette à faire valider d'abord).

G2-05, G2-15, G2-21, G2-23 et G2-24 sont faits (acceptés techniquement ; liste de verbes Bloom à relire). G2-26 (parcours), G2-28 (éditeur du déroulé) et G2-18 étape 1 (Word du programme et du syllabus) sont faits ; G2-28 et G2-18 étape 1 sont dans `main` (demandes de fusion n° 1 et n° 2). G2-18 étape 2 (dossier de conception) et G2-29 (« Établi par ») sont dans `main` (demandes n° 3 et n° 4). G2-27 étape 1 (import d'un référentiel collé) est faite sur la branche `g2/import-referentiel`, pas encore fusionnée. Demandes en attente : G2-22 (programme et syllabus : fait avec PDF par impression ; reste le Word), G2-25 (critères d'objectif enregistrés), G2-27 (import d'un référentiel). Suite au choix de la direction : G2-18 (carte et exports dans l'application) ou G2-13. En parallèle, côté humain : ouvrir un Word produit dans Microsoft Word et essayer l'application avec un lecteur d'écran (G2-06, G2-07).

*Ancienne rédaction, conservée pour mémoire :*
Faire trancher les points 1 à 3 (notamment l'écart au modèle V0.1, désormais réduit par DEC-G2-001), puis G2-02 (brancher les validateurs sur `zod/mini`), en parallèle de G2-07 (ouverture des DOCX dans Word par une personne). G2-03 (code de production) ne démarre qu'après.

## Avertissements
- La fixture du dépôt est une reconstruction (2 663 octets) du fichier Drive (3 581 octets).
- Les empreintes SHA-256 de l'INDEX G0 n'ont pas été recalculées.
- Les adresses de commit : première révision avec une adresse générique, les suivantes avec `julie@formaswift.com`.

## Aperçu en ligne (01/12/2026)
Projet Vercel `formaswift-atelier-pedagogique` relié au dépôt privé. Chaque branche poussée donne un déploiement d'aperçu protégé par la connexion Vercel. La branche de production reste `main` (pas de mise en ligne publique). Les projets créés restent dans le navigateur de la personne qui les ouvre.

**Mise à jour 03/12** : G2-30 et G2-31 fusionnés dans `main` (PR 8). G2-32 (import d'un programme ou d'un syllabus, DEC-G2-026) sur `g2/import-programme`, non fusionné ; rapport `reports/G2-32_RAPPORT.md`. Pistes suivantes : essai sur de vrais programmes d'organismes (non versionnés), points « ensuite » de l'audit (copier une partie, export réorganisé, boutons de suppression discrets, exemple enrichi, essai utilisateur).

**Mise à jour 03/12 (suite)** : G2-32 et G2-33 fusionnés dans `main` (PR 9 et 10). G2-34 (modalités d'évaluation selon le niveau visé, DEC-G2-027) sur `g2/modalites-evaluation`, non fusionné ; rapport `reports/G2-34_RAPPORT.md`. Attention : le noyau de données est à 39,4 Ko gzip pour un plafond de 40 Ko. Pistes suivantes inchangées : points « ensuite » de l'audit.

**Mise à jour 03/12 (fin de matinée)** : G2-34 fusionné (PR 11). G2-35 (noyau allégé à 36,5 Ko gzip, test instable de l'import corrigé) sur `g2/noyau-allege`, non fusionné ; rapport `reports/G2-35_RAPPORT.md`. Les textes d'aide de Bloom sont dans `src/domain/bloomGuide.ts` : ne pas les réexporter depuis `index.ts` (la garde de poids l'interdit). Pistes suivantes : points « ensuite » de l'audit.

**Mise à jour 03/12 (après-midi)** : G2-35 fusionné (PR 12). G2-36 (copier le document ou une partie, DEC-G2-028) sur `g2/copier-documents`, non fusionné ; rapport `reports/G2-36_RAPPORT.md`. `src/domain/clipboard.ts` reste hors de `index.ts` (chargé par l'interface). À faire côté humain : coller un document copié dans Microsoft Word et Google Docs. Pistes suivantes : export réorganisé, suppressions discrètes, exemple enrichi, essai utilisateur.
