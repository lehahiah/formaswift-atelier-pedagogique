# Missions G1 : responsabilités et réalisation

Les rôles sont des responsabilités, pas des agents lancés. **Aucun agent indépendant n'a été mobilisé en G1** : un seul agent a tenu tous les rôles, en passes distinctes (production, tests, relecture). Cela ne vaut pas audit indépendant (risque K12).

| Mission (numérotation du brief) | Rôle tenu | Sortie | Contrôle effectué | Statut |
|---|---|---|---|---|
| G1-01 Modèle de données | Architecte | `spikes/data-model` : schéma Zod, validateurs, calculs, migration, enveloppe | 53 tests exécutables (dont 18 d'équivalence zod/mini), mutation vérifiée | accepté techniquement |
| G1-02 Carte et granularisation | UX/dev | `spikes/mindmap` : modèle, SVG, sous-cartes, arbre ARIA | 28 tests dont 8 au clavier dans Chromium | accepté techniquement, réserves accessibilité |
| G1-03 Export Word | Expert documentaire | `spikes/export-word` | OOXML inspecté, ouverture LibreOffice, tests communs `exports.test.ts` | accepté techniquement, **Word non testé** |
| G1-04 Export PDF | Expert documentaire | `spikes/export-pdf` (Chromium et react-pdf) | pdfinfo, pdftotext, rendu des pages, tests communs `exports.test.ts` | accepté techniquement, arbitrage direction demandé |
| G1-05 Sauvegarde | Architecte | `spikes/persistence` | 10 tests Chromium persistant | accepté techniquement, Chromium seul |
| G1-06 Rapport contradictoire | Qualité/recette | `reports/` | relecture distincte du même agent | produit, non indépendant |

Détail des travaux parallèles : aucun. Les interfaces ont été stabilisées avant usage (snapshot commun).
