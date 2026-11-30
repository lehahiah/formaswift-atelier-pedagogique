# G2-21 : carte avec panneau du nœud sélectionné

Date : 30/11/2026. Branche `g2/carte-panneau` (issue de `g2/navigation`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Suite de G2-15 : la page Carte restait la plus chargée (quinze boutons alignés au-dessus de l'arbre).

## Réalisé
- **Barre du haut réduite à trois boutons** : « Ajouter une compétence principale », Annuler, Rétablir.
- **Panneau « Nœud sélectionné »** : nom du nœud, objectifs liés, actions groupées en « Ajouter » (branche, parent, même niveau, objectif) et « Organiser » (renommer, monter, descendre, remonter, rendre enfant, replier), liste « Déplacer sous », suppression. Les noms des boutons et les raccourcis clavier sont inchangés.
- **Mise en page** : la carte graphique à gauche, large ; le panneau et l'arbre à droite, qui suivent le défilement. Sur téléphone, tout passe en une colonne (panneau d'abord).
- **Sélection conservée** : quitter l'espace Carte puis y revenir garde le même nœud sélectionné (mémorisée sans redessiner la page).
- Pas de panneau quand la carte est vide : le message d'aide reste.

## Tests
`npm test` : **255 tests, 255 réussis**, deux exécutions complètes consécutives après la dernière modification. 4 tests ajoutés : contenu et regroupement du panneau, barre du haut réduite, actions du panneau appliquées au bon nœud (le panneau reste sur ce nœud après « Monter »), sélection conservée entre espaces, carte vide sans panneau. Les tests de la carte, inchangés, passent sans modification de leurs vérifications.

## Anomalies trouvées et corrigées
- **A-32** : mémoriser la sélection dans l'état de la page ajoutait un rendu par sélection et rendait instable un test clavier existant (touches Origine puis flèche bas enchaînées). Corrigé en mémorisant dans une référence, sans rendu. Le test, lui, n'a pas été modifié.
- **A-33** : deux de mes nouveaux tests cliquaient la racine de l'arbre au lieu d'une feuille (le texte recherché figure dans la racine, qui contient tout). Défaut de test, pas du produit.

## Limites
1. Chromium seulement ; téléphone réel non testé ; lecteur d'écran non testé.
2. Le panneau est sur la droite : au clavier, l'ordre de lecture est panneau, arbre, carte (et non carte d'abord).
3. Sur une très grande carte, le panneau et l'arbre à droite défilent dans leur propre zone ; non mesuré à 150 nœuds.
4. Le bandeau fixe de couverture et l'annulation globale en en-tête de la maquette ne sont pas faits.
5. Aucun utilisateur réel (T11) ; relecture non indépendante.

## Prochaine action proposée
Essai avec une personne extérieure sur le parcours complet (créer, cartographier, rédiger des objectifs), puis choix entre G2-18 (exports Word et PDF dans l'application) et G2-13 (italiques).
