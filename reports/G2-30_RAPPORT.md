# G2-30 : corrections rapides issues de l'audit utilisateur

Date : 02/12/2026. Branche `g2/ergonomie-rapide`. Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Origine
Audit de navigation et de design demandé par la direction (artefact `71uWXbg975BFi56FkcCCT5`) : parcours piloté dans Chromium, ordinateur et téléphone. La direction a validé les quatre corrections « tout de suite ».

## Réalisé
1. **Aide** : bouton « Aide et contact » dans la colonne de gauche, bouton « Aide » dans la barre du téléphone et en tête de chaque projet. Le panneau parle de l'espace courant (à quoi il sert, comment faire, exemple de l'étape) et indique comment joindre FormaSwift (www.formaswift.com). Le rond « ? » décoratif de la carte de conseils devient « i » pour ne plus passer pour un bouton.
2. **Parcours** : le panneau ouvert après la création se réduit en pastille dès qu'on change d'espace ; il ne masque plus la page.
3. **Vocabulaire** : « Télécharger une sauvegarde » au lieu de « Exporter en JSON », « Télécharger l'image de la carte » au lieu de « en SVG », « compétence » au lieu de « nœud » dans les écrans, « Variantes » masqué quand il n'y en a qu'une, « sans objet » remplacé.
4. **Finitions** : le texte « les objectifs et le scénario s'ajouteront dans les prochains lots » est remplacé par une indication utile ; les listes « Lieu à préciser » et « Format à préciser » ne sont plus tronquées.

## Constat d'audit corrigé
La « colonne de gauche coupée » signalée dans la première version de l'audit était un effet de mes captures pleine page (la colonne reste fixe pendant le défilement) : retirée du rapport.

## Tests
`tests/ergonomie.browser.test.ts` (5 : aide sur ordinateur et téléphone avec contenu de l'espace et contact, fermeture par Échap, parcours réduit au changement d'espace, aucun mot de jargon ni texte d'outil inachevé dans les écrans principaux, listes lisibles en entier). Tests existants mis à jour pour les nouveaux libellés (aucun comportement retiré ; le test du parcours vérifie désormais la réduction en pastille).

## Anomalies trouvées en route
- Le bouton d'aide prévu pour le téléphone s'était inséré dans l'en-tête de la colonne de gauche (même logo dans les deux) : déplacé.
- Une règle de style affichait la barre du téléphone sur ordinateur : corrigée avant tout envoi.
- Le panneau d'aide affichait un instant le contenu précédent (espace lu après l'ouverture) : l'espace est maintenant lu au rendu. Trouvé par un test.

- **Test intermittent de la taxonomie de Bloom** (1 échec sur 9 exécutions, puis reproduit) : la fenêtre se remplit une fraction de seconde après son ouverture, et deux tests lisaient ses champs à l'instant de l'ouverture. Ils attendent maintenant la valeur ; 10 exécutions sur 10 vertes ensuite. Le comportement pour l'utilisateur n'est pas en cause (délai imperceptible).
- **Erreur de méthode** : un commit intermédiaire (`8386706`) a été poussé alors qu'un essai venait d'échouer (la commande enchaînait les tests et le commit sans condition). Corrigé par le commit suivant ; à l'avenir, le commit ne part que si les tests sont verts.

## Reste (audit, « ensuite »)
Boutons « Copier le document » et « Copier cette partie » ; espace Export réorganisé et plus encourageant ; suppressions en style discret ; exemple enrichi ; essai avec de vraies personnes.
