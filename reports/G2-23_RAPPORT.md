# G2-23 : présentation en plateforme, exemples cliquables, conseils

Date : 01/12/2026. Branche `g2/plateforme` (issue de `g2/carte-panneau`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Première impression de la direction : l'outil faisait « page de site », pas « plateforme professionnelle ». Exemples fournis, couleurs conservées. Maquette validée (« bon niveau ») puis mise en œuvre. Demande en cours d'essai : des exemples cliquables dans le formulaire de nouveau projet.

## Réalisé
- **Coque de plateforme** : barre latérale (logo, Nouveau projet, Accueil et projets, espaces du projet ouvert, 5 projets récents, conseil, rappel de stockage), zone centrale avec halo, pied de page conservé. Sur téléphone : logo en haut, menu des espaces en barre d'onglets en bas.
- **Accueil** : titre « Quelle formation concevons-nous ? » (mot surligné), formulaire de création en premier, **quatre exemples cliquables** (un clic remplit titre, besoin et public ; modifiables ; le chip choisi est marqué), « Pour démarrer » (exemple complet, import), liste des projets en dessous.
- **Conseils contextuels** par espace, avec « Utile », « Pas utile » et fermeture. Petits confettis au clic sur un exemple et sur « Utile » (absents si l'utilisateur demande moins d'animations).
- Relief au survol des cartes et des exemples, bouton principal qui s'enfonce. Palette légèrement adoucie, ombres légères.
- Décision DEC-G2-013.

## Tests
`npm test` : **260 tests, 260 réussis, quatre exécutions complètes consécutives** après la dernière modification. 5 tests ajoutés (`tests/platform.browser.test.ts`) : barre latérale et titre, exemples (remplissage, modification, création conservant les valeurs, changement d'exemple), récents et menu des espaces dans la barre latérale, conseils (propres à l'espace, fermables), téléphone (sans barre latérale, sans défilement horizontal, exemples au toucher). Mutation : retirer le remplissage du besoin par l'exemple fait échouer le test.

## Anomalies trouvées et corrigées
- **A-34** : le style des étiquettes de la présentation (majuscules) a contaminé le menu des espaces ; vu sur capture, corrigé (portée limitée aux exemples).
- **A-35** : les exemples placés avant le bouton de création changeaient l'ordre de tabulation et faisaient échouer le test clavier de création ; les exemples sont désormais **avant** les champs (choisir d'abord, modifier ensuite), l'ordre titre, besoin, public, créer est inchangé.
- **A-36** : le repère de bannière (landmark) disparaissait sur ordinateur ; ajouté dans la barre latérale.
- **A-37** : les projets récents chargeaient et contrôlaient chaque projet en entier, ce qui ralentissait la grande carte ; lecture légère des titres à la place. Deux défauts de mes tests (suppression, ouverture de la grande carte) dépendaient d'un ordre d'événements non garanti ; ils attendent maintenant la page chargée et la liste rafraîchie.
- Dépendance ajoutée : `@types/react-dom` (MIT, développement). Le registre des licences est régénéré ; des paquets optionnels d'autres plates-formes de Next.js (musl) y apparaissent sans être utilisés.

## Limites
1. Chromium seulement ; téléphone réel non testé ; lecteur d'écran non testé ; mode sombre non vérifié visuellement.
2. Les conseils sont des textes d'illustration ; ils ne s'affichent pas sur téléphone.
3. Aucun utilisateur extérieur (T11) ; relecture non indépendante.
4. Les aperçus Vercel du dépôt reconstruisent à chaque envoi : l'aperçu de cette branche est la version à essayer.

## Prochaine action
Essai par la direction de l'aperçu, puis choix entre G2-24 (taxonomie de Bloom interactive pour les verbes d'action), G2-18 (exports dans l'application) et G2-22 (syllabus et programme).
