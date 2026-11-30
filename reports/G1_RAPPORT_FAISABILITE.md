# Rapport de faisabilité technique G1 (G1-06)

FormaSwift, Atelier de conception pédagogique. Date : 30/11/2026. Branche `g1/faisabilite`.
**Ce rapport ne vaut pas autorisation de mise en production.** Il a été rédigé et relu par le même agent : voir la [relecture contradictoire](./G1_RELECTURE_CONTRADICTOIRE.md), qui n'est pas un audit indépendant.

## 1. Synthèse

Les cinq fonctions techniques critiques ont été éprouvées par des essais exécutables, avec des fichiers réellement produits. **Aucune n'est bloquante.** Quatre réserves sont à lever avant de s'appuyer sur G1 : Word n'a pas été ouvert dans Word, aucun lecteur d'écran n'a été utilisé, tout est testé dans un seul navigateur, et un arbitrage de la direction est nécessaire sur le PDF.

| Essai | Verdict | Réserve principale |
|---|---|---|
| G1-01 Modèle de données | Accepté techniquement | Schéma partiel : 11 entités du modèle V0.1 absentes |
| G1-02 Carte et granularisation | Accepté techniquement | Lecteur d'écran non testé ; carte non branchée à une vraie interface de projet |
| G1-03 Export Word | Accepté techniquement | **Non ouvert dans Microsoft Word** (LibreOffice et inspection OOXML seulement) |
| G1-04 Export PDF | Accepté techniquement | Compromis balisage contre confidentialité : **arbitrage direction** |
| G1-05 Sauvegarde | Accepté techniquement | Chromium seul ; éviction du stockage non évitée |

Recommandation d'architecture : **application web statique, locale (sans serveur applicatif), Next.js/React/TypeScript, validation `zod/mini`, persistance IndexedDB avec export JSON, exports Word et PDF générés dans le navigateur**. Détail au §9.

## 2. Compte rendu au format du brief

- **Mission et objectif** : G1, démontrer par des résultats reproductibles la faisabilité technique de l'atelier. Pas de développement de l'application complète.
- **Documents effectivement consultés** : sur le Drive, les 10 documents de pilotage (INDEX, Orchestrateur V1.0, Cahier V0.2, DECISIONS, BACKLOG, RISQUES, MISSIONS, G1_FAISABILITE, RECETTE, HANDOFF, CHANGELOG), les 7 spécifications V0.1 et `T01_fixture.json`. **Non consultés** : les 14 fichiers du dossier « 01 - Sources et références » (kit DRANE : droits non vérifiés). Les fichiers ont été lus en texte converti : intégrité octet par octet et SHA-256 non vérifiés.
- **Travaux réellement réalisés** : voir §3 à §8.
- **Fichiers** : `spikes/` (5 essais), `tests/` (7 fichiers), `scripts/`, `artifacts/` (22 fichiers dont DOCX, PDF, SVG, PNG, JSON), `reports/`, `docs/`, `references/`, `fixtures/`.
- **Tests** : `npm test` : 105 tests, 105 réussis, 0 échec (`reports/g1-vitest.json`). Deux mutations volontaires ont fait échouer les tests concernés avant restauration du code.
- **Décisions** : `docs/decisions/DEC-G1-001` à `010`.
- **Niveau de confiance** : élevé sur ce qui a été exécuté ; moyen sur la portée (un seul agent, un seul navigateur, un seul jeu de données réel) ; faible sur Word et sur l'accessibilité réelle (non testés).
- **Prochaine action** : faire trancher les arbitrages, puis G2-01 et G2-02 (voir `docs/pilotage/HANDOFF.md`).

## 3. G1-01 : modèle de données

Réalisé : schéma Zod `atelier-0.1` versionné, enveloppe d'export (version, date, somme de contrôle SHA-256), migrations, validateurs, calculs, instantané commun. **53 tests** (dont 18 d'équivalence `zod/mini`).

Prouvé : import de T01 (via adaptateur) ; unicité des identifiants par collection ; 6 types de référence orpheline refusés ; cycles et auto-boucles (décomposition et dépendance) refusés avec le chemin du cycle ; durées négatives ou non entières refusées ; **durée 120 min** calculée sur les occurrences, évaluation intégrée jamais recomptée (T07), évaluation autonome comptée une fois, durée inconnue = total partiel (jamais zéro), durée indicative de grain jamais ajoutée ; couverture 3/3 par activités, évaluations, critères, N/A sur projet vide ; 2 ressources distinctes.

**Lacunes et contradictions relevées** (détail dans la relecture) :
- Fixture et modèle divergent (noms de champs, `criterion` contre `criteria`, 1:1 contre N:N, `expected` et `internalNote` hors modèle).
- Entités du modèle V0.1 non implémentées : Variant, Module, Session, PathEdge, Intervention, DistancePlan, AfestPlan, Adaptation, SupportAction, CatalogEntry, PersonalTemplate (et Scale, DesignException, StoryboardUnit, ExportProfile de l'addendum). T02, T03, T04, T09 sont donc **hors portée de G1**.
- `ActivityAssessment` réduit à `Assessment.activityId` : une évaluation ne peut pas couvrir plusieurs activités (DEC-G1-003).
- Quatre familles d'identifiants en collision entre documents (E, A, C, D).

## 4. G1-02 : carte mentale et granularisation

Réalisé : modèle métier pur (ajout, renommage, déplacement avec refus de cycle, réordonnancement, suppression contrôlée avec aperçu et détachement des objectifs, couverture par nœud en états textuels) ; arbre ARIA pilotable au clavier (flèches, Origine/Fin, F2 ou Entrée, A ou Insertion, Suppr, Alt+flèches, Ctrl+Z, Ctrl+Y, repli) ; SVG autonome avec titre, description, légende, symboles d'état ; découpage en sous-cartes. **28 tests, dont 8 pilotent un Chromium réel au clavier uniquement.** Le modèle ne dépend d'aucune bibliothèque graphique.

Mesures (conteneur cloud, ordre de grandeur seulement) : 150 nœuds chargés en 5 ms ; 40 pressions de flèche en 1,3 s (réaffichage complet de l'arbre à chaque touche) ; SVG de 150 nœuds, 1342 px de large.

**Lisibilité à l'impression (T06)** : la carte entière de 150 nœuds donne un corps effectif de **8,8 px** en A4 paysage (seuil retenu 9,3 px, soit 7 pt) : **illisible**. Découpée en 17 sous-cartes de 21 nœuds au plus, chaque carte est lisible (corps effectif 12 px, soit sans réduction). Seule la **largeur** a été mesurée : la hauteur de page, la pagination des sous-cartes et les cartes de plus de 150 nœuds ne sont pas testées.

Anomalies trouvées par les tests et corrigées : enfants remontés dans le mauvais ordre à la suppression d'un parent ; carte d'ensemble déséquilibrée (une branche dépliée plus profondément que ses sœurs) ; libellés longs ne passant pas à la ligne, d'où un corps effectif de 3 px.

**Sondage React Flow 13.0.3** (hors dépôt, minimal) : MIT ; 475 Ko minifié (156 Ko gzip) ; chaque nœud est un arrêt de tabulation (4 nœuds, 4 arrêts, d'où 150 arrêts pour 150 nœuds, contre un seul avec la tabulation itinérante de l'arbre) ; trois éléments SVG focalisables avant les nœuds ; rôle `group` ; aucune édition, ajout ni suppression clavier observés ; déplacement clavier non observé dans ce test minimal (non concluant). Conclusion : ne remplace pas l'arbre ARIA ; reste candidat comme **rendu** au-dessus du modèle (G2-09).

## 5. G1-03 et G1-04 : exports

**Une seule source** : `buildSnapshot` produit l'instantané dont dérivent Word et PDF (et le JSON). Les totaux, objectifs, ressources et titres d'activités sont comparés automatiquement dans les trois formats.

**Mise à jour (30/11, après réception de Manrope et de la charte V1.4)** : palette, logo horizontal officiel, barre rose sous le titre et tailles de la charte appliqués aux trois exports ; contrôle visuel des premières pages des trois rendus. **Manrope** : les trois exports utilisent désormais Manrope Regular et Bold ; le Word embarque les polices dans le fichier. Contrôle visuel des premières pages des deux PDF seulement ; Word non revu à l'œil après ce changement.

**Page de garde (ajoutée le 30/11)** : les trois exports s'ouvrent sur la couverture « pédagogie » de la charte V1.4 (fond officiel avec logo, barre rose, cercles et copyright ; textes par-dessus : intitulé de l'atelier, titre du projet, sous-titre, version et date, public, durée). Elle n'a ni en-tête courant ni numéro de page ; le numérotage compte la couverture (la page suivante est « Page 2 sur 5 »). Le texte de la couverture est généré depuis l'instantané, comme le reste. Le copyright de la couverture est dans l'image du fond (non sélectionnable), l'alternative textuelle l'indique.

**Word (docx 9.16.2)** : 5 pages A4 (couverture, corps, déroulé en paysage, fin). OOXML inspecté : 6 tableaux natifs avec ligne d'en-tête répétée, 31 lignes non coupables, titres natifs (Titre, 7 niveaux 1, 4 niveaux 2), carte en image avec texte alternatif, version textuelle équivalente de la carte, pied de page de chaque page avec copyright et « Page X sur Y », langue fr-FR, propriétés du document, aucun tiret cadratin. Converti sans erreur par LibreOffice 24.2.7 : 4 pages, mêmes totaux. Test multi-pages (60 activités ajoutées) : en-têtes répétés, total 7 h 00.
**Non vérifié** : ouverture dans Microsoft Word, édition réelle des cellules dans Word.

**PDF** :

| | A : Chromium (HTML imprimé) | B : react-pdf 4.9.2 | C : impression par le navigateur |
|---|---|---|---|
| Exécution | **Serveur** (Chromium) | **Navigateur** | Navigateur |
| Balisé | **Oui** (Tagged: yes), langue `fr`, titre | **Non** | Non testé |
| Pagination | 5 pages (couverture), déroulé en paysage | 5 pages | Non testé |
| Tableaux multi-pages | En-tête répété, lignes non coupées, aucun mot hors page | En-tête répété (prop `fixed`) | Non testé |
| Texte sélectionnable | Oui, accents et apostrophes corrects | Oui | Non testé |
| Polices | Manrope TrueType intégrée (repli Inter pour quelques symboles) | Manrope TrueType intégrée (Helvetica pour le texte non stylé) | |
| Poids | 120 Ko | 59 Ko | |
| Défauts observés | Aucun bloquant | Césure automatique des mots (« jugement » coupé), titre de section orphelin en bas de page | |

PDF/UA : **non revendiqué et non validé** (aucun outil de validation utilisé).

**Génération 100 % cliente prouvée** (K15) : dans Chromium, `docx` produit le Word en 71 ms et react-pdf le PDF en 248 ms, sans aucune requête externe. Poids de ces deux bibliothèques : bundle d'export de 2,0 Mo minifié (650 Ko gzip) : à charger **à la demande**, au moment de l'export.

**Anomalie A-09 corrigée en partie** : les cellules de liste des tableaux d'objectifs, de progression et de ressources sont bornées (5 à 6 éléments puis « + N autre(s) activité(s), voir le déroulé ») ; le jeu de 60 activités passe de 33 à 18 pages (le déroulé complet en occupe l'essentiel). Reste à faire en G2-12 : matrice d'alignement D07 et vrai test de lisibilité.

**Export apprenant (T12)** : ni la note interne ni les alertes de conception n'apparaissent dans Word et PDF. **Brouillon (T10)** : statut explicite, « 1 h 40 (total partiel) », « Non renseigné », alertes.

## 6. G1-05 : sauvegarde et réversibilité

Réalisé : IndexedDB sans dépendance ; écriture transactionnelle ; validation avant écriture ; révision précédente conservée ; lecture vérifiée (version, somme de contrôle, relations) ; import atomique avec remplacement explicite ; rappel d'export. **11 tests dans un Chromium à profil persistant**, dont fermeture complète du contexte et réouverture.

Prouvé : projet restauré à l'identique avec mêmes calculs ; révision courante altérée détectée et précédente restaurée sans rien supprimer ; enregistrement corrompu et version inconnue refusés, enregistrements conservés ; quota simulé : ancien état strictement identique ; IndexedDB inaccessible : erreur explicite ; import invalide, altéré ou orphelin : rien n'est modifié ; carte modifiée puis sauvegardée et restaurée.

Limites : `navigator.storage.persisted()` vaut `false` : **le navigateur peut effacer les données** (le quota de 10 Go observé est celui de ce conteneur). Seul l'export JSON protège réellement. Firefox et Safari non testés.

## 7. Dépendances, licences, maintenance, poids

Registre généré : [REGISTRE_DEPENDANCES_LICENCES.md](./REGISTRE_DEPENDANCES_LICENCES.md) : 92 paquets, 60 atteints depuis une dépendance de production, tous sous licence permissive d'après leur champ `license`. **Limite** : champ lu, pas d'audit juridique ; polices : Manrope Regular et Bold (OFL 1.1) fournies par FormaSwift et intégrées après la première rédaction de ce rapport, sans variante italique.

Rythme de publication npm (relevé du 30/11/2026, indicateur de maintenance, pas une garantie) :

| Paquet | Version | Licence | Versions sur 12 mois | Dernière publication |
|---|---|---|---|---|
| docx | 9.16.2 | MIT | 23 | 28/11/2026 |
| @react-pdf/renderer | 4.9.2 | MIT | 14 | 26/11/2026 |
| zod | 4.6.7 | MIT | 26 | 12/10/2026 |
| @xyflow/react (sondage) | 13.0.3 | MIT | 16 | 23/11/2026 |
| playwright (tests) | 1.63.0 (la 1.65.1 existe ; 1.63.0 conservée pour correspondre au Chromium installé) | Apache-2.0 | 15 | 13/11/2026 |
| vitest (tests) | 5.1.2 | MIT | 29 | 25/11/2026 |

**Poids** : validation Zod complète = 454 Ko minifiés (93 Ko gzip), soit 97 % du bundle de la carte (469 Ko, 98 Ko gzip) ; `zod/mini` = 16 Ko (5,7 Ko gzip) pour un schéma équivalent. Bundle d'export : voir §5. L'outil lui-même reste donc léger **à condition d'adopter `zod/mini`** et de charger les exports à la demande. **Prouvé après coup** : le schéma complet réécrit en `zod/mini` donne les mêmes verdicts (18 tests) et un bundle de 25,6 Ko (8,7 Ko gzip) au lieu de 463 Ko (96 Ko gzip) ; un import de constante depuis le module de schéma réembarquait tout Zod, corrigé par `version.ts`. Les validateurs de production restent à brancher sur la variante mini (G2-02).

## 8. Risques d'accessibilité et de sécurité

**Accessibilité (aucune conformité revendiquée)** :
- Constaté : tabulation itinérante, focus visible (contour ≥ 2 px), annonces par région `aria-live`, alternative textuelle de la carte, états de couverture en symboles et en mots, aucun glisser-déposer, contrastes calculés : charte V1.4, anthracite #2F3E46 sur blanc 11,1:1, blanc sur turquoise profond #007A6E 5,2:1, gris de texte #65757D sur blanc 4,8:1 (tous ≥ 4,5:1, valeurs calculées par moi, non auditées).
- **Non constaté** : usage d'un lecteur d'écran (les événements clavier sont simulés par Playwright), zoom 200 %, mode contraste élevé, audit automatisé, bordures de tableaux (gris 2,5:1 : sous 3:1).
- Documents : Word structuré (titres, en-têtes de tableau, texte alternatif) mais non vérifié avec le vérificateur d'accessibilité de Word ; PDF A balisé, PDF B non balisé ; aucun PDF/UA.

**Sécurité et confidentialité** : aucune donnée personnelle ni de santé ; aucune télémétrie ; aucune requête externe lors de la génération cliente (vérifié) ; import sans exécution de contenu (texte contenant du code conservé comme chaîne, testé) ; échappement XML des libellés dans le SVG (testé) ; rien dans le code d'identifiants ou de clés. **Non fait** : revue de sécurité des dépendances au-delà de `npm audit` (0 vulnérabilité signalée à l'installation), politique CSP, sécurité d'un futur hébergement.

## 9. Architecture recommandée

1. **Application statique côté client**, sans compte ni serveur applicatif (D005 conforté). Next.js/React/TypeScript acceptable ; **un export statique suffit**, Next n'apporte pas de valeur sans serveur. À confirmer en G2 selon l'hébergement visé (Vercel).
2. **Modèle métier indépendant de l'interface** (ce qu'ont fait les spikes) ; le rendu graphique de la carte (SVG maison ou React Flow) est interchangeable.
3. **Validation** : `zod/mini` (DEC-G1-008) ou chargement différé.
4. **Persistance** : IndexedDB avec révision précédente et somme de contrôle, **plus export JSON obligatoire et rappelé**. Demander `navigator.storage.persist()` à étudier.
5. **Exports générés dans le navigateur** : Word avec `docx` (prouvé), PDF avec react-pdf par défaut (prouvé, non balisé), **voie « PDF accessible » à arbitrer** : impression navigateur du gabarit HTML (non testée) ou Chromium auto-hébergé (envoie les données à un serveur : contraire à D005 sauf auto-hébergement maîtrisé).
6. **Carte** : arbre ARIA clavier comme vue de référence, graphique SVG comme vue dérivée, sous-cartes pour les grands projets.
7. Ne **pas** retenir en l'état : react-pdf pour un PDF accessible ; React Flow comme seule interface d'édition.

## 10. Limites de G1

Un seul agent ; un seul navigateur (Chromium 158) ; un seul jeu de données réel (T01) et deux variantes dérivées ; ni Word, ni lecteur d'écran, ni Firefox, ni Safari ; 150 nœuds au plus ; modèle partiel ; mesures de temps prises dans un conteneur cloud ; charte V1.4 appliquée en fin de phase (palette, Manrope, logo officiel) mais **jamais validée par la direction ni contrôlée en impression** (CMJN, taille minimale du logo à 35 mm non vérifiée) ; références juridiques non revérifiées (aucune règle juridique implémentée) ; Drive lu en texte converti. Les anomalies trouvées sont listées dans la relecture contradictoire.
