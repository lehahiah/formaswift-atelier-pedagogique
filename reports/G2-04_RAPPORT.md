# G2-04 : carte des compétences en production

Date : 30/11/2026. Branche `g2/carte`. Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Mission et objectif
A02 / F02 : une carte mentale éditable en production, active et non illustrative, accessible au clavier, avec une version textuelle équivalente. Acceptation du backlog : T06, T13, T14.

## Travaux réalisés
- Modèle de carte et rendu SVG de G1 déplacés dans `src/domain/mindmap` (indépendants de React et de Next.js, garde automatique).
- **Éditeur de carte** dans la fiche projet (`MindMapEditor`), sur la même donnée que le reste du projet : la carte est une projection des nœuds et relations, jamais une seconde saisie.
  - **Arbre ARIA** (référence) : tabulation itinérante (un seul arrêt), niveau, position et effectif annoncés, repli et dépli, renommage sur place.
  - **Trois voies équivalentes** : clavier (flèches, F2, A, Maj+A, Suppr, Alt+flèches, Ctrl+Z et Ctrl+Y), **barre d'actions** (boutons nommés, avec leurs raccourcis déclarés), et liste **« Déplacer sous »** à la place du glisser-déposer. Une branche ne peut pas être placée sous l'une de ses sous-branches (refus annoncé).
  - **Suppression contrôlée** : avertissement avec le nombre de sous-éléments et d'objectifs liés ; deux choix (supprimer la branche, ou garder les sous-éléments à la place du nœud) ; les objectifs sont détachés, jamais supprimés ; une feuille sans dépendance se supprime tout de suite.
  - **Annuler et rétablir** (100 étapes, en mémoire) ; ne défont jamais la fiche saisie entre-temps ; un ajout suivi de la saisie de son intitulé compte pour une seule annulation.
  - **Carte graphique SVG** et **version textuelle équivalente** synchronisées ; export SVG de la carte entière et de la branche sélectionnée ; avertissement au-delà de 40 nœuds (illisible imprimée en une page).
  - Enregistrement différé (600 ms : une rafale d'opérations donne une sauvegarde) avec vidage à la fermeture de la page.
- Construction unique de l'application avant tous les tests de bout en bout (`vitest.config.ts`, `tests/global-build.ts`) : deux constructions concurrentes auraient écrasé `out/`.

## Tests
`npm test` : **200 tests, 200 réussis**. **12 tests de bout en bout** pour la carte (Chromium, application construite) :
- carte vide, première compétence, vues synchronisées, persistance après rechargement ;
- **construction et réorganisation au clavier seul** (ajout, frère, monter, descendre, devenir enfant, remonter, renommer) avec identifiants conservés et ordre vérifié dans l'enregistrement ;
- repli et dépli, `aria-level`, `aria-posinset`, `aria-setsize`, un seul arrêt de tabulation, focus visible ;
- **sans clavier** : barre d'actions et liste de déplacement, refus annoncé d'un déplacement impossible ;
- cycle refusé, structure inchangée ;
- **T14** : aperçu, Échap annule, objectif détaché (vérifié dans l'enregistrement), Ctrl+Z restaure, Ctrl+Y rétablit, bouton Annuler ; parent supprimé avec sous-éléments conservés dans l'ordre ; feuille supprimée et annulée ;
- **T13** : un renommage dans l'arbre, la carte graphique, la version textuelle, l'enregistrement et l'export JSON, sans changer les identifiants ni les liens des objectifs ;
- l'historique ne défait pas la fiche ;
- **T06** : 150 nœuds importés, 40 flèches en **0,2 à 0,4 s**, Fin et Origine, repli de la racine en 8 ms, exports SVG de la carte (150 nœuds) et d'une branche (85 nœuds) ; mesures dans `reports/g2-04-mesures.json` ;
- SVG exporté : libellés échappés, légende, version textuelle de même effectif.

**Mutations vérifiées** : désactiver le refus de cycle fait échouer le test de bout en bout ; remplacer la restauration par « garder l'état courant » fait échouer trois tests (T14, feuille annulable, fiche préservée). Code restauré. Le domaine refuse un cycle par deux contrôles successifs : le premier désactivé, le second le rattrape, donc le test unitaire de domaine ne détecte pas cette mutation seule ; c'est de la défense en profondeur, pas un trou de test, mais je le signale.

## Anomalies trouvées et corrigées
- **A-22** : la version textuelle affichait des identifiants techniques d'objectifs (« o-bc7beb83 ») ; elle affiche maintenant leurs libellés.
- **A-23** : ajouter une branche puis la nommer comptait pour deux étapes d'annulation (trouvé par un test que j'avais mal écrit, puis jugé légitime comme défaut d'ergonomie) ; fusionnées en une.
- **A-24** : la carte graphique et la version textuelle défilent mais n'étaient pas atteignables au clavier ; rendues focalisables (région nommée).
- Erreurs de mes tests (identifiants de l'exemple remappés à l'ouverture, ordre de parcours de l'arbre, bouton « Replier » sur une feuille, focus resté sur un bouton d'export) : le produit était correct.

## Limites
1. **Aucun lecteur d'écran** n'a été utilisé : le schéma ARIA « treeview » est implémenté et testé au clavier par Playwright, pas avec NVDA, JAWS ou VoiceOver (G2-06). Aucune conformité n'est revendiquée.
2. **Objectifs** : l'application ne permet pas encore de créer ni de lier un objectif (G2-05). Les états de couverture n'apparaissent que sur les projets importés (exemple, fichier).
3. **Échelle** : 150 nœuds mesurés ; l'arbre et la liste « Déplacer sous » sont rendus en entier, sans virtualisation (G2-17).
4. **Historique** : en mémoire, perdu au rechargement ; deux onglets sur un même projet s'écrasent sans avertissement (G2-19).
5. **Exports** : la carte est exportable en SVG ; elle n'est pas encore dans des documents Word ou PDF de l'application (G2-18, lot C).
6. **Variantes** : la carte est commune à toutes les variantes (nœuds partagés) ; la couverture affichée est celle de la première variante.
7. **Chromium seul** ; mobile mesuré visuellement une fois, jamais testé au toucher.
8. **Aucun utilisateur réel** (T11 non fait) : l'ergonomie (nombre de boutons, vocabulaire) n'a jamais été vue par un novice.
9. **Relecture non indépendante.**

## Niveau de confiance
Élevé sur l'intégrité des données et les opérations (domaine et bout en bout, mutations vérifiées). Moyen sur l'accessibilité réelle (clavier prouvé, lecteur d'écran inconnu). Faible sur l'ergonomie pour un débutant (jamais testée).

## Prochaine action
G2-05 (objectifs et grains, liens explicites, couverture, T01) : permettre de créer des objectifs observables, de les lier aux nœuds, de granulariser sans correspondance rigide, et d'afficher la couverture. À lancer sur votre accord.
