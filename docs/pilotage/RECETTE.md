# Recette : état après G1

Version : spikes G1 (branche `g1/faisabilite`). Environnement : Node 22.23.5, Chromium 158.0.8127.36, LibreOffice 24.2.7.2. Commande globale : `npm test` (105 tests, 105 réussis). **Aucune application complète n'existe** : les cas T01 à T15 sont des cas de bout en bout de l'application, G1 n'en prouve que les briques. Statuts : voir AGENTS.md §5.

| Test | Attendu (cahier V0.2) | Statut G1 | Obtenu et preuve |
|---|---|---|---|
| T01 | Atelier 120 min, 3 objectifs, ressources, évaluations, exports | **Brique prouvée** (porte G4 pour le bout en bout) | Fixture importée, 120 min, couverture 3/3, 2 ressources ; DOCX et PDF avec mêmes totaux ; carte éditable et sauvegarde JSON. `tests/data-model`, `tests/exports.test.ts` |
| T02 | Hybride 840 min : 420 P, 180 S, 240 A | Non exécuté | Modalités absentes du schéma G1 |
| T03 | AFEST | Non exécuté | `AfestPlan` absent du schéma G1 |
| T04 | Tronc 60 + alternative 20 ou 40 = 80 / 100 | Non exécuté | `PathEdge` absent du schéma G1 (K05 partiel) |
| T05 | Ressource référencée trois fois = une ligne de production | **Prouvé au niveau données et exports** | r1 utilisée 3 fois, 2 ressources distinctes, une ligne chacune dans DOCX et PDF |
| T06 | 150 nœuds, repli, clavier, sous-cartes lisibles | **Prouvé pour le modèle, le SVG et l'arbre** | 150 nœuds chargés en 5 ms (JS), 40 flèches en 1,3 s dans Chromium ; 17 sous-cartes ≤ 21 nœuds, corps effectif ≥ 12 px en A4 paysage ; carte entière 8,8 px (illisible). `artifacts/g1-03/T06-mesures-lisibilite.json`. **Hauteur de page, 500 nœuds et plus, non testés** |
| T07 | Évaluation intégrée 30 min = 30 min | **Prouvé** (calcul) | `tests/data-model/validate.test.ts` |
| T08 | JSON malformé ou lien orphelin : refus sans écraser | **Prouvé** | Données et persistance : projet courant inchangé après import invalide |
| T09 | Variante dupliquée | Non exécuté | `Variant` absent du schéma G1 |
| T10 | Export brouillon explicite | **Prouvé** | Statut « Brouillon », total partiel `1 h 40`, « Non renseigné », alertes, DOCX et PDF |
| T11 | Test novice réel | **Non exécuté** | Exige une personne réelle (G6) |
| T12 | Export apprenant sans note interne ni donnée sensible | **Prouvé** sur la fixture et sur le brouillon | Absence de la note et des alertes de conception dans DOCX et PDF. Aucune donnée de santé n'existe dans le schéma |
| T13 | Renommage propagé dans toutes les vues | **Partiel** | Arbre, SVG, outline et modèle cohérents ; objectifs liés conservés. Propagation vers les exports non testée après renommage |
| T14 | Suppression liée : avertissement, annulation, restauration | **Prouvé** (carte) | Aperçu des dépendances, confirmation, Échap annule, objectif détaché non supprimé, Ctrl+Z restaure. Autres entités (ressources, activités) non couvertes |
| T15 | Word/PDF ouverts, mêmes données, accents, tableaux multipages | **Prouvé avec réserve** | LibreOffice et pdftotext, 60 activités supplémentaires : en-têtes répétés, aucun mot hors page, 18 pages après bornage des listes (33 avant). Cinq pages pour T01 (couverture comprise). **Ouverture dans Microsoft Word non testée** |

## Essais G1 complémentaires

| Essai | Résultat | Preuve |
|---|---|---|
| Altération du fichier (somme de contrôle) | Détectée, importé refusé | `envelope.test.ts`, `persistence.browser.test.ts` |
| Révision courante altérée en base | Précédente restaurée, enregistrement altéré conservé | `persistence.browser.test.ts` |
| Version de schéma inconnue | Refus, original conservé | idem |
| Quota de stockage simulé | Sauvegarde refusée, ancien état strictement identique | idem |
| IndexedDB inaccessible | Erreur explicite, pas d'exception | idem |
| Fermeture complète du navigateur puis réouverture | Projet restauré à l'identique, mêmes calculs | idem |
| Génération DOCX et PDF dans le navigateur | Réussie, aucune requête externe | `client-side-exports.browser.test.ts` |
| Mutation volontaire des règles de durée et de révision précédente | Les tests échouent (3 et 3 échecs), puis code restauré | exécutions du 30/11/2026 |

## Non réalisé (explicite)

Lecteur d'écran, zoom 200 %, audit d'accessibilité automatisé, Firefox et Safari, Microsoft Word, PDF/UA (non validé), relecture indépendante, test novice.
