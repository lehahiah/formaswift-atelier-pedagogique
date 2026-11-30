# Risques : revue G1

Probabilité et impact qualitatifs. Les risques G0 sont conservés et réévalués ; K14 à K23 sont nouveaux.

| ID | Risque | Avant | Après G1 | Ce qui a été fait | Résiduel et prochaine revue |
|---|---|---|---|---|---|
| K01 | Complexité excessive | Élevée / élevée | inchangé | Périmètre G1 restreint à cinq essais | Test novice réel (T11) non fait, G6 |
| K02 | Word/PDF illisibles ou impossibles localement | Moyenne / élevée | **Réduit** : moyenne / moyenne | DOCX et PDF réels, ouverts dans LibreOffice, pdftotext, rendu des pages ; génération cliente prouvée | **Word non testé** (G2-07) ; polices de la charte absentes |
| K03 | Perte de données navigateur | Moyenne / élevée | **Réduit** : moyenne / moyenne | Révision précédente, somme de contrôle, import atomique, rappel d'export | Éviction non évitée (`persisted: false`) ; Firefox et Safari non testés (G2-08) |
| K04 | Carte non accessible | Élevée / élevée | **Réduit partiellement** (arbre ARIA, boutons, liste « Déplacer sous », sans glisser-déposer, en production depuis G2-04) | Arbre ARIA, tabulation itinérante, focus visible, outline textuel, états en symboles, annonces | **Lecteur d'écran non testé** ; événements clavier simulés ; aucune revendication de conformité (G2-06) |
| K05 | Double comptage des durées | Moyenne / élevée | **Réduit** (G2-01) | Calcul sur occurrences, évaluation intégrée, durée inconnue, **durées par chemin (T04)** | Énumération plafonnée à 1000 chemins ; boucles de remédiation et activités simultanées hors V1 ; durées par séquence « selon le parcours » |
| K06 | Droits des sources académiques | Élevée / élevée | inchangé | Aucune source tierce copiée ; registre des références | Licences du kit DRANE non vérifiées, avant diffusion |
| K07 | Erreur réglementaire | Moyenne / élevée | inchangé | Aucune règle juridique implémentée en G1 | Références non revérifiées ; G6 |
| K08 | Données sensibles saisies librement | Moyenne / élevée | inchangé | Fixture fictive ; note interne exclue de l'export apprenant (T12) | Avertissements de saisie à concevoir (G2) |
| K09 | Divergence entre exports et application | Moyenne / élevée | **Réduit** | Instantané commun ; totaux comparés DOCX, PDF, JSON | Deux moteurs PDF : gabarits à garder synchronisés si les deux sont conservés |
| K10 | Dépendance logicielle incompatible | Moyenne / élevée | **Réduit** | 92 paquets, licences permissives, versions exactes | Champ `license` seulement ; Zod voir K14 |
| K11 | Collision d'identifiants entre annexes | Moyenne / moyenne | **Confirmé** | 4 familles de collisions relevées (E, A, C, D, voir relecture) ; unicité par collection testée | Préfixes de domaine à adopter au schéma (D009) |
| K12 | Relecture non indépendante | Élevée / moyenne | inchangé | Limite écrite partout | Revue indépendante (G2-11) |
| K13 | Charte exacte non disponible | Moyenne / moyenne | **Réduit, validée par la direction le 30/11 (DEC-G2-007)** | Restent à vérifier avant impression : CMJN ou Pantone, taille minimale du logo, couleur du « i » à petite taille ; pas d'italique (DEC-G2-009) | Avant toute impression |
| K14 | Poids de la validation côté client | | **Résolu en G2-02** : faible / faible | Zod complet 454 Ko (93 Ko gzip) remplacé par `zod/mini` ; carte mentale 98 Ko gzip vers 14 Ko ; garde automatique contre le retour de Zod complet | Équivalence prouvée (18 tests), 25,6 Ko avec `zod/mini` ; reste à brancher `validate.ts` et `envelope.ts` (G2-02) |
| K15 | PDF balisé incompatible avec « sans serveur » | | **Élevée / moyenne** | Comparaison A, B, C | **Arbitrage de la direction** (DEC-G1-006) |
| K16 | Lisibilité des grandes cartes à l'impression | | Moyenne / moyenne | Sous-cartes ≤ 40 nœuds, corps effectif ≥ 12 px en paysage mesuré à 150 nœuds | Hauteur de page et 500+ nœuds non testés |
| K17 | Dépendance à des outils d'essai (Chromium, LibreOffice) | | Faible / moyenne | Versions consignées ; tests de conversion ignorés si LibreOffice absent | Environnement d'intégration continue à définir |
| K18 | Fixture incohérente avec le modèle | | Faible / moyenne | Adaptateur et tests | **Accepté** : l'original est conservé (DEC-G2-008) |
| K19 | Tableaux d'export non bornés (cellule « Activités liées ») | | **Réduit** : faible / moyenne | Constaté sur le jeu T15 (33 pages) puis listes bornées (18 pages) | Matrice d'alignement D07 en G2-12 |
| K20 | Nom de fichier accentué remplacé par « download » dans Chromium sans interface | | Faible / faible | Noms de fichier sans accents (le contenu garde ses accents) ; cause non établie | À vérifier dans un navigateur ordinaire (G2-07) |
| K21 | Données locales perdues si le navigateur efface le site | | Moyenne / élevée | Révision précédente, récupération, rappel d'export, demande de protection du stockage | Seul l'export JSON protège ; Firefox et Safari non testés (G2-08) |
| K22 | Historique d'annulation perdu au rechargement ; deux onglets sur un même projet s'écrasent | | Moyenne / faible | Historique en mémoire annoncé ; enregistrement différé avec vidage à la fermeture de page | G2-19 |
| K23 | Grandes cartes (plus de 500 nœuds) non testées : rendu complet de l'arbre et de la liste de déplacement | | Faible / moyenne | 150 nœuds mesurés (40 flèches en 0,2 à 0,4 s) | G2-17 |

