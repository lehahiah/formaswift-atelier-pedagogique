# G2-26 : parcours en bas à droite, exemples à tout moment

Date : 01/12/2026. Branche `g2/parcours` (issue de `g2/syllabus`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Après « Créer un projet », on arrive sur une Vue d'ensemble pleine de zéros, sans repère. La direction demande un encart qui incite à suivre des étapes et montre où l'on en est, comme la liste de démarrage de Stripe : en bas à droite, étapes qui se barrent au fur et à mesure, on sait où cliquer et où remplir, dans l'ordre ; et pouvoir revoir un exemple à tout moment.

## Réalisé
- **Parcours en bas à droite, présent dans tous les espaces** : pastille « Parcours : n sur 5 » (réduite par défaut), panneau de cinq étapes (décrire le besoin, cartographier, rédiger les objectifs, relire les contrôles, sauvegarder en JSON). Les étapes faites sont cochées et **barrées**, la **prochaine est mise en évidence** en vert, « Continuer : … » mène à l'espace concerné, chaque étape renvoie à son espace.
- **Un exemple de chaque étape, à tout moment** (« Voir un exemple ») : tiré de l'exemple « Gérer un désaccord professionnel », affiché dans une fenêtre, **jamais ajouté au projet** (vérifié par test).
- **Après « Créer le projet »**, le parcours s'ouvre tout seul, une seule fois ; ensuite il reste réduit jusqu'à ce que la personne l'ouvre.
- **« Masquer le parcours »** le retire, le choix est mémorisé ; « Mode guidé » le ramène.
- **Coches dans le menu** des espaces dont l'étape est faite.
- **Vue d'ensemble d'un projet vide** : « Pas encore » à la place de « 0 sur 0 ».
- L'ancien encart de parcours de la Vue d'ensemble est remplacé par ce parcours.

## Tests
`npm test` : **280 tests, 280 réussis, trois exécutions complètes consécutives** après la dernière modification de comportement. 5 tests ajoutés ou remplacés : parcours réduit par défaut et étapes dans l'ordre, étape suivante en évidence, étapes faites barrées, présence dans tous les espaces, coche dans le menu ; ouverture unique après création ; exemple de chaque étape sans modifier le projet ; masquer, mémoriser, rétablir ; vue d'ensemble d'un projet vide. Les tests de création de projet réduisent le parcours pour qu'il ne recouvre pas les éléments testés.

## Anomalies trouvées et corrigées
- **A-41** : le style des boutons principaux (ombre d'enfoncement) s'appliquait aux liens du parcours (trait gris sous les libellés) ; vu sur capture, corrigé.
- **A-42** : la déduction des étapes de ma première version (encart sur la Vue d'ensemble, visible seulement avec « Mode guidé ») ne répondait pas à la demande : présence dans un seul espace et masqué par défaut.

## Limites
1. **Étapes déduites des données** : « Décrire le besoin » est faite quand le besoin est renseigné ; « Cartographier » quand la carte a plus d'un nœud ; « Objectifs » dès un objectif ; « Contrôles » quand il n'y a aucune alerte ; « Sauvegarder » après un export JSON dans la session. Ce sont mes choix, à ajuster.
2. Sur téléphone, le panneau ouvert recouvre une grande partie de l'écran (il se réduit d'un geste) ; non essayé sur un appareil réel.
3. Les exemples sont ceux de « Gérer un désaccord professionnel » ; un exemple par métier serait à prévoir.
4. Chromium seulement ; lecteur d'écran non testé ; mode sombre non vérifié à l'œil ; aucun utilisateur extérieur (T11) ; relecture non indépendante.

## Prochaine action
Essai de l'aperçu par la direction. Idée notée pour un lot ultérieur : G2-27, import d'un référentiel qui récupère les verbes et compétences.
