# Transmission : fin de G1, préparation de G2

## À lire d'abord
1. `AGENTS.md`. 2. `reports/G1_RAPPORT_FAISABILITE.md`. 3. `reports/G1_RELECTURE_CONTRADICTOIRE.md`. 4. `docs/pilotage/BACKLOG.md` (section G2). 5. `docs/decisions/`.

## État réel
- Dépôt privé `lehahiah/formaswift-atelier-pedagogique`. `main` : structure initiale. Travail G1 : branche `g1/faisabilite`. **Aucune pull request créée, aucun déploiement, aucune publication.**
- G1-01 à G1-05 : accepté techniquement avec réserves (voir rapport). G1-06 : rapport produit, **relecture non indépendante**.
- 105 tests, 105 réussis (`npm test`). Aucune anomalie bloquante ouverte.
- Aucun code de production : `src/` est vide. Les spikes sont jetables.

## Fichiers produits
`spikes/` (cinq essais), `tests/`, `scripts/`, `artifacts/` (DOCX, PDF, SVG, PNG, JSON), `reports/`, `docs/`, `references/`, `fixtures/T01_fixture.json` (reconstruction).

## Tests non exécutés ou limités
Microsoft Word, lecteur d'écran, Firefox, Safari, PDF/UA, test novice (T11), chemins alternatifs (T04), variantes (T09), hybride et AFEST (T02, T03), cartes de plus de 150 nœuds, relecture indépendante.

## Points qui exigent un arbitrage de la direction
1. **PDF** (DEC-G1-006) : confidentialité sans serveur (react-pdf, non balisé) contre PDF balisé (Chromium serveur) ; impression navigateur non testée.
2. **Écart au modèle V0.1** (DEC-G1-003) : liens en tableaux d'identifiants, `ActivityAssessment` réduit.
3. **Charte V1.4** : appliquée aux exports (palette, Manrope, logo, barre rose). Elle est marquée « prototype à valider » : confirmer, ainsi que l'impression (CMJN, taille minimale du logo) et l'absence d'italique.
4. **Fixture Drive** : l'original est incohérent avec le modèle (voir relecture) ; faut-il la corriger côté Drive ?

## Prochaine action concrète
Faire trancher les points 1 à 3, puis lancer G2-01 (compléter le schéma) et G2-02 (`zod/mini`), en parallèle de G2-07 (ouverture des DOCX dans Word par une personne).

## Avertissements
- La fixture du dépôt est une reconstruction (2 663 octets) du fichier Drive (3 581 octets).
- Les empreintes SHA-256 de l'INDEX G0 n'ont pas été recalculées.
- Les adresses de commit : première révision avec une adresse générique, les suivantes avec `julie@formaswift.com`.
