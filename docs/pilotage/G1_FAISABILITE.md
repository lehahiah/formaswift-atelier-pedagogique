# G1 : protocoles d'essais techniques et résultats

Protocoles de départ : `G1_FAISABILITE.md` du G0 (Drive). Jeu de données : `fixtures/T01_fixture.json`, exclusivement fictif. Ce document consigne **ce qui a été réellement exécuté**.

Environnement : Linux (conteneur cloud), Node 22.23.5, Chromium 158.0.8127.36 (Playwright 1.63.0), LibreOffice 24.2.7.2, poppler 24.02.0 (pdftotext, pdfinfo, pdftoppm), Vitest 5.1.2. Commande : `npm test`. Dernière exécution : **188 tests, 188 réussis, 0 échec, 0 ignoré** (`reports/g1-vitest.json`).

| Protocole G0 | Exécuté | Résultat | Preuve |
|---|---|---|---|
| 1. JSON : schéma versionné, import, export, réimport, syntaxe invalide, doublon d'identifiant, lien orphelin, cycle, projet valide intact | oui | 53 tests réussis (dont 18 d'équivalence zod/mini) | `tests/data-model/` |
| 2. Carte : afficher, modifier, déplacer, replier, ajouter, supprimer avec avertissement, alternative textuelle, clavier, SVG, 150 nœuds | oui | 28 tests réussis (modèle, SVG, 8 au clavier dans Chromium) | `tests/mindmap*.ts`, `artifacts/g1-02` |
| 3. DOCX : titre, tableau natif, carte et alternative, critères, ouverture dans un lecteur, structure OOXML, 120 min, trois objectifs, tableau multipage, accents | oui, **lecteur : LibreOffice uniquement** | réussi | `tests/exports.test.ts`, `artifacts/g1-03` |
| 4. PDF : même instantané, ouverture, rendu de chaque page, texte extractible, marges, lisibilité, totaux comparés au DOCX et au JSON | oui | réussi (deux moteurs) | `tests/exports.test.ts`, `artifacts/g1-04` |
| 5. Persistance : fermeture et reprise, erreur de stockage, limitations, sauvegarde externe | oui, **Chromium seul** | réussi | `tests/persistence.browser.test.ts`, `artifacts/g1-05` |
| 6. Rapport | oui | voir `reports/` | |
| Ajout G1 : génération 100 % cliente (risque K15) | oui | DOCX et PDF (react-pdf) générés dans Chromium, sans requête externe | `tests/client-side-exports.browser.test.ts`, `artifacts/g1-client` |

Règle d'acceptation G0 : « G1 acceptée uniquement si carte, sauvegarde et deux exports ont des preuves réelles ; sinon partiel ou bloqué ». Les preuves existent pour les quatre ; les réserves figurent dans le rapport (Word non ouvert dans Word, lecteur d'écran non testé, Chromium seul, relecture non indépendante).
