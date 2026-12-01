# Relecture contradictoire de G1

**Limite essentielle** : cette relecture a été faite par **le même agent** qui a produit le code, les tests et le rapport, en passe séparée. Elle **ne vaut pas audit indépendant** (risque K12). Aucun autre agent ni aucune personne n'est intervenu. Une revue indépendante reste à faire (G2-11).

Méthode : tentative de mettre les résultats en défaut (données invalides, altérations, mutations du code), puis inspection visuelle de pages rendues, puis recherche de ce que les tests ne couvrent pas.

## 1. Incohérences entre les documents G0 (signalées avant intégration)

| # | Incohérence | Traitement en G1 |
|---|---|---|
| I1 | **Numérotation G1** : le brief nomme G1-05 la sauvegarde et G1-06 le rapport ; le backlog G0 nomme G1-05 « comparer options et licences » et n'a pas de mission de sauvegarde ; `MISSIONS.md` G0 nomme G1-05 le rapport | Brief suivi, correspondance dans BACKLOG (DEC-G1-010) |
| I2 | **Dépôt** : D007 interdit un dépôt distant sans arbitrage et D008 préfère un dépôt local ; le brief et la direction demandent un dépôt privé dédié | Demande explicite de la direction : D007 et D008 levées pour ce dépôt (DEC-G1-001) |
| I3 | **Fixture contre modèle V0.1** : `source`/`target` contre `sourceId`/`targetId` ; `nodeId` unique contre liens N:N (`ObjectiveNode`) ; `criterion` (chaîne, évaluation e1) et `criteria` (tableau, évaluation e2) dans le même fichier ; `expected` et `internalNote` hors modèle ; pas d'enveloppe de version | Adaptateur `fixture-0.1`, original non modifié (DEC-G1-002, K18) |
| I4 | **Collisions d'identifiants** (K11) : `E01…` = catalogue d'évaluations (14 entrées) **et** catalogue d'exports (11 entrées) ; `A01…` = catalogue d'activités (16), règles d'accessibilité (10) **et** tâches du backlog ; `C01…` = contrôles d'évaluation **et** tâches du backlog ; `D01…` = diagrammes (10), tâches du backlog **et** `D001…` décisions | Unicité testée par collection ; préfixes de domaine à adopter (D009) |
| I5 | **`ActivityAssessment`** : l'addendum V0.2 demande une relation explicite ; le modèle V0.1 passe par `AssessmentLink` (objectif) sans occurrence temporelle | Réduit à `Assessment.activityId` : écart assumé, à valider (DEC-G1-003) |
| I6 | **Couverture** : la spec Évaluation la définit par un seul ratio (objectifs liés sur objectifs actifs) ; la spec Exports (D02) exige des états séparés activité, évaluation, critères | Trois ratios séparés, numérateur et dénominateur affichés, N/A sans objectif |
| I7 | **Orchestrateur §2** dit les huit spécifications « non réputées déposées sur Drive » ; INDEX et HANDOFF les disent déposées | Constaté : elles sont sur le Drive. Aucun impact |
| I8 | **Schéma réputé couvert** : le modèle V0.1 ne contient pas `Scale`, `DesignException`, `Accommodation` (spec Évaluation) ni `StoryboardUnit`, `ExportProfile` (addendum) tous deux annoncés | Hors G1 ; listé comme lacune (rapport §3) |
| I9 | **Fixture sans consigne, intervention formateur ni modalité** alors que le déroulé par défaut (spec Exports §3) les prévoit | Colonnes non inventées ; mention « à compléter » dans les documents |

Vérifiés cohérents : somme des activités de la fixture = 120 ; couverture 3/3 ; 2 ressources ; T02 840 min = 420 + 180 + 240 ; exemple multimodal 720 = 360 + 150 + 210.

## 2. Anomalies trouvées pendant G1

| # | Anomalie | Comment trouvée | Statut |
|---|---|---|---|
| A-01 | Suppression d'un parent en « remontant les enfants » : enfants placés après leurs frères au lieu de la place du nœud supprimé | Test (échec) | **Corrigée**, test conservé |
| A-02 | Libellés de carte sans retour à la ligne : carte de 150 nœuds à corps effectif 3 px même découpée | Mesure de lisibilité que j'avais d'abord mal bornée | **Corrigée** (retour à la ligne) ; seuil durci dans le test |
| A-03 | Carte d'ensemble déséquilibrée : une branche dépliée plus profondément que ses sœurs | **Inspection visuelle seulement** : le test précédent passait avec ce défaut | **Corrigée** ; test d'équilibre ajouté |
| A-04 | DOCX : titre de section orphelin en bas de page | Inspection visuelle | **Corrigée** (`keepNext`) |
| A-05 | DOCX : en-tête « Évaluation » coupé en deux lettres par ligne | Inspection visuelle | **Corrigée** (largeurs) |
| A-06 | PDF A : durées coupées (« 20 / min », « 2 h / 00 ») dans le déroulé | Inspection visuelle | **Corrigée** (`nowrap`) |
| A-07 | Brouillon : repère « 0 min à ? » peu clair | Test T10 | **Corrigée** (« À partir de 0 min (durée inconnue) ») |
| A-08 | react-pdf : clés React en double (avertissement) | Exécution | **Corrigée** |
| A-09 | **Tableau des objectifs : la cellule « Activités liées » est illimitée** ; avec 60 activités liées à 2 objectifs, deux lignes dépassent une page et le document passe à 33 pages avec des cellules de gauche vides | Inspection visuelle du jeu T15 (après coup) | **Corrigée en partie** : listes bornées (5 à 6 éléments puis renvoi au déroulé), 33 pages ramenées à 18, test ajouté ; matrice d'alignement D07 à faire (G2-12) |
| A-10 | Mes propres erreurs de test : en-tête Word dans un autre fichier XML, entités `&apos;` non décodées, course sur la région `aria-live` | Échecs de tests | Corrigées, **c'était le test qui était faux, pas le produit** ; vérifié par relecture du rendu |

Aucune anomalie bloquante n'est ouverte. A-09 est corrigée en partie (reste la matrice D07). Ajouts du 30/11 : **A-11** extraction de texte des libellés en capitales espacées (« AT E L I E R ») : espacement réduit ; **A-12** pied de page PDF affichant « réservés.A Page » (échappement CSS), vu à l'œil, **corrigé** ; **A-13** métadonnées de couverture Word absentes dans LibreOffice (paragraphes encadrés en fin de section), **corrigé** ; **A-14** fond de couverture rogné par Chromium (marges de page), **corrigé**.

## 3. Ce que j'ai tenté de casser

- Entrées : JSON malformé, JSON non objet, version absente, version inconnue, somme de contrôle fausse, doublon, 6 types de référence orpheline, cycles de décomposition et de dépendance, auto-boucle, durées négatives et fractionnaires, projet vide, texte contenant du code.
- Mutations volontaires du code : (1) comptage des évaluations intégrées dans la durée : 3 tests échouent ; (2) suppression de la révision précédente : 3 tests échouent. Code restauré, 100 % des tests repassent. Cela prouve que **ces deux règles** sont gardées par des tests ; pas les autres.
- Stockage : quota simulé, IndexedDB inaccessible, enregistrement altéré, version inconnue, fermeture complète du navigateur.

## 4. Faiblesses de mes propres vérifications

1. **Inspection visuelle partielle** (couverture ajoutée ensuite : regardée sur les trois rendus, page 2 du PDF Chromium et page 1 du Word ; pas les autres pages).  Voir aussi : Pages réellement regardées : DOCX concepteur (4 pages, via LibreOffice), PDF Chromium concepteur (pages 2 et 3), react-pdf (pages 1 et 3), brouillon (page 1), T15 (page 3). **Non regardées** : versions apprenant, pages 1 et 4 du PDF Chromium, pages 2 et 4 de react-pdf, T10 en Word, T15 en Word, les 33 pages de T15 hormis une.
2. **Les tests d'export lisent du texte** (`pdftotext`, XML) : ils ne détectent ni un défaut de mise en page, ni un contraste, ni une image mal placée. A-03 à A-06 n'ont été vus qu'à l'œil.
3. **« Aucun mot hors page »** (T15) ne contrôle que les boîtes de texte, avec une marge de 20 pt, pas les bordures ni les images.
4. **Clavier simulé** : les événements viennent de Playwright, pas d'un clavier, ni d'un lecteur d'écran. Aucun résultat sur la restitution vocale.
5. **Quota simulé** par remplacement de `put` : ce n'est pas une vraie erreur de quota du navigateur.
6. **LibreOffice n'est pas Word** : la mise en page et la gestion des tableaux peuvent différer.
7. **Données de test synthétiques** : la carte de 150 nœuds est un arbre régulier d'éventail 4 à libellés longs, peu représentatif d'une vraie cartographie ; un seul jeu métier (T01).
8. **Mesures de temps** : une exécution, conteneur cloud, pas de répétition ni de médiane.
9. **Angle mort commun** : mêmes auteur du code et des tests, donc mêmes hypothèses. Exemple : j'ai d'abord écrit un test de lisibilité qui validait un résultat illisible (A-02).
10. **Licences** : champ `license` lu automatiquement, jamais confronté aux fichiers de licence ni aux binaires embarqués (Chromium, polices).
11. **Fixture reconstruite** : les tests portent sur la reconstruction, pas sur le fichier Drive octet par octet.
12. **Zod mini** : équivalence testée sur T01, l'enveloppe et 15 mutations, pas exhaustivement (pas de test à données aléatoires) ; messages d'erreur de `zod/mini` non comparés à ceux de `zod`. Dépendance cachée (import d'une constante) trouvée **par la mesure**, pas par un test : un test de poids du bundle serait utile en G2.
13. **Manrope** : intégrée après la rédaction de la relecture. Pages regardées ensuite : PDF Chromium page 1, react-pdf pages 1 et 3. Non regardées : Word avec polices intégrées (l'intégration est vérifiée par la présence de `word/fonts/*.odttf`, pas par un rendu), les autres pages, les variantes. Le rendu du Word dans Word lui-même reste inconnu.
14. **Références juridiques et sources académiques** non revérifiées (aucune règle juridique implémentée).

## 5. Critères d'acceptation de G1 (brief §13)

| Critère | Résultat | Réserve |
|---|---|---|
| Modèle validé par tests exécutables | Oui (53 tests) | Schéma partiel |
| T01 importé et contrôlé | Oui | Via adaptateur, fixture reconstruite |
| Carte modifiée et sauvegardée | Oui (11 tests dont carte modifiée puis restaurée après fermeture) | Pas encore d'interface de projet complète |
| Granularisation représentable sans perte | Oui (aller-retour identique) | Un grain par objectif dans T01 |
| Version Word générée et vérifiée | Oui, avec réserve | **Pas ouverte dans Word** |
| Version PDF générée et vérifiée | Oui | PDF/UA non validé ; arbitrage direction |
| Export et réimport sans perte | Oui | |
| Risques techniques documentés | Oui (K01 à K19) | |
| Dépendances et licences examinées | Oui | Examen documentaire seulement |
| Limites d'accessibilité identifiées | Oui | Aucun test avec technologie d'assistance |
| Anomalies bloquantes corrigées ou consignées | Oui (aucune bloquante ; A-09 corrigée en partie) | |
| Recommandation d'architecture | Oui (rapport §9) | |
| Documents de pilotage actualisés | Oui | |

## 6. Verdict

**G1 : accepté techniquement, sous les réserves ci-dessus. Non validé par la direction. Non audité indépendamment.** Cela autorise de préparer G2, pas de produire ni de publier.
