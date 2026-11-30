# G2-04b : petits « + » sur la carte et conseil de rotation

Date : 30/11/2026. Branche `g2/carte-plus` (issue de `g2/carte`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demandes de la direction
1. Pouvoir ajouter une branche **en descendance ou en ascendance**, avec un petit « + » comme dans les logiciels de carte mentale.
2. Sur téléphone, **demander de tourner l'écran en paysage**.

## Travaux réalisés
- **Domaine** (`src/domain/mindmap/model.ts`) :
  - `insertParent` : un **nouveau parent au-dessus** d'un nœud. Il prend la place du nœud parmi ses frères, le nœud et toute sa descendance deviennent ses enfants ; identifiants, ordre et liens aux objectifs conservés. Pour une racine : une nouvelle racine au-dessus, à la même place parmi les racines.
  - `addSiblingAfter` : un frère **juste après** le nœud (et non plus à la fin, comme dans les logiciels de carte mentale).
  - `mapGeometry` (`svg.ts`) : positions et dimensions réelles de la carte, utilisées pour placer les commandes sur la carte.
- **Carte graphique interactive** :
  - un clic ou un toucher sélectionne un nœud (anneau de sélection) ; le survol à la souris montre les mêmes commandes ;
  - **trois « + »** sur le nœud actif : **à gauche** un parent au-dessus, **à droite** une branche enfant, **dessous** une branche au même niveau ; chacun est un vrai bouton nommé (« Ajouter une branche enfant à « X » »), avec infobulle ;
  - l'intitulé se saisit **directement sur la carte** (zone de saisie à l'emplacement du nœud) ; **double-clic** : renommer sur la carte.
- **Arbre, barre d'actions et clavier** : nouveau bouton « Ajouter un parent » et touche **P** ; **Maj+A** et « Ajouter au même niveau » insèrent désormais après le nœud.
- **Conseil de rotation** : sur écran de 700 px de large ou moins tenu en portrait, un encadré invite à tourner le téléphone en paysage ; il disparaît de lui-même en paysage et sur ordinateur, se masque avec un bouton, et ce choix est mémorisé pour la session. **Une page web ne peut pas forcer la rotation** : c'est une suggestion.

## Tests
`npm test` : **216 tests, 216 réussis**, vérifié deux fois de suite (stabilité). 7 tests de domaine (frère après, parent au-dessus, racine, identifiants et objectifs conservés, refus, géométrie identique au SVG) et 9 tests de bout en bout : « + » nommés et au survol, enfant, frère après, parent (identifiants et objectifs conservés dans l'enregistrement), nouvelle racine au-dessus avec une seule annulation, Échap et double-clic, clavier (P, Maj+A, bouton), **toucher en paysage** (contexte tactile émulé), conseil de rotation (visible en portrait, absent en paysage et sur ordinateur, masquable, mémorisé).

## Anomalies trouvées et corrigées
- **A-25** : sur un nœud d'une ligne, le « + » du dessous recouvrait le centre du nœud et interceptait les clics ; le double-clic ajoutait un frère au lieu de renommer. Trouvé par un test ; les « + » sont désormais **hors du centre du nœud** (cibles de 24 px, taille minimale WCAG 2.2), et ce test reste en garde.
- **A-26** : un test du rappel d'export s'appuyait sur le titre affiché pour savoir que l'enregistrement était fait ; depuis G2-04 le titre suit la saisie avant l'enregistrement, ce qui rendait le test instable. Il constate maintenant l'enregistrement dans la base. Défaut de mon test, pas du produit.
- **A-27** : les noms des boutons de la barre (« Ajouter une branche ») devenaient ambigus avec ceux des « + » ; les tests ciblent maintenant le nom exact. Les « + » ont un nom plus long et précis, ce qui est voulu.
- Détails d'affichage : « + » coupé en fin de ligne dans le conseil (espaces insécables), bouton collé au texte.

## Limites
1. **Téléphone** : toucher testé en navigateur émulé, jamais sur un appareil réel. En portrait, la carte reste utilisable mais à l'étroit, d'où le conseil. Le seuil de 700 px est un choix de ma part.
2. **Lecteur d'écran** : non testé. Les « + » sont atteignables au clavier (après la région de la carte) et leurs équivalents (A, Maj+A, P, boutons de la barre) existent ; la voie de référence reste l'arbre.
3. **Grandes cartes** : le déplacement des « + » et de l'anneau a été vérifié sur la carte de l'exemple, pas à 150 nœuds avec défilement.
4. **Survol** : pas d'équivalent au toucher (le toucher sélectionne, ce qui montre les « + »).
5. **Conflit possible** : un clic très proche du bord d'un nœud peut tomber sur un « + » du nœud voisin quand celui-ci est actif ; non mesuré.
6. **Relecture non indépendante** ; aucun utilisateur réel (T11).

## Prochaine action
G2-05 (objectifs et grains, couverture, T01) sur votre accord. Option à discuter : un « + » de plus pour créer directement un **objectif** à partir d'un nœud (mêmes gestes que la carte mentale).
