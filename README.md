# FormaSwift, atelier de conception pédagogique

Dépôt privé du projet d'atelier interactif de conception pédagogique. État : **phase G1 (faisabilité technique)**, aucun produit livrable. Instructions permanentes : [AGENTS.md](./AGENTS.md).

## Résultat de G1 en bref

Cinq expérimentations indépendantes, **175 tests automatisés** (dont 20 pilotant un Chromium réel : carte, persistance, génération cliente) et des fichiers réellement produits dans [`artifacts/`](./artifacts). Voir le [rapport de faisabilité](./reports/G1_RAPPORT_FAISABILITE.md) et la [relecture contradictoire](./reports/G1_RELECTURE_CONTRADICTOIRE.md). Le franchissement de G1 ne vaut pas autorisation de mise en production.

## Organisation

| Dossier | Contenu |
|---|---|
| `docs/pilotage/` | INDEX, BACKLOG, DECISIONS, RISQUES, RECETTE, CHANGELOG, HANDOFF, MISSIONS, G1_FAISABILITE |
| `docs/decisions/` | Fiches de décision `DEC-G1-00x` et `DEC-G2-00x` |
| `docs/specifications/` | `SCHEMA_ATELIER_0.2.md` : résumé du schéma de données |
| `references/` | Registre des sources (liens, licences) |
| `fixtures/` | `T01_fixture.json` (fictif) |
| `assets/` | Manrope (OFL), logo et fond de couverture de la charte V1.4 |
| `spikes/data-model` | G1-01 : schéma Zod versionné, validateurs, calculs, migration, enveloppe JSON, instantané |
| `spikes/mindmap` | G1-02 : modèle métier de carte, rendu SVG, découpage en sous-cartes, arbre ARIA clavier |
| `spikes/export-word` | G1-03 : export DOCX (docx) |
| `spikes/export-pdf` | G1-04 : export PDF, option A Chromium, option B react-pdf |
| `spikes/persistence` | G1-05 : sauvegarde IndexedDB avec révision précédente et somme de contrôle |
| `tests/` | Vitest (+ Playwright pour la carte et la persistance) |
| `artifacts/` | DOCX, PDF, SVG, PNG, JSON réellement générés |
| `reports/` | Rapports, mesures, registre des dépendances et licences |

## Lancer

```bash
npm install
npm test
npm run g1:exports
```

© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.
