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
