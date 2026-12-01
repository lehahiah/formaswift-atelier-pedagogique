# Registre des sources et références

Règle (D006) : les documents tiers ne sont **pas** versés dans ce dépôt. On enregistre le lien, l'auteur et les conditions de réutilisation connues. Statut des licences : **non vérifié** tant que non indiqué autrement.

## 1. Documents de la phase G0 (propriété FormaSwift, sur le Drive)

Dossier principal : https://drive.google.com/drive/folders/1r6boi28gISsPefaOC4Ahut_lH2gEXSgX (accès confirmé en lecture le 30/11/2026).

| Document | ID Drive | Taille Drive | SHA-256 déclaré dans INDEX.md | Lu |
|---|---|---|---|---|
| FormaSwift_Orchestrateur_V1.0.md | 1Tft6_UK_lcnYEwAP1O6CR67Xoqxpop9W | 12 020 o | 14d872e7…19ac8 | oui |
| FormaSwift_Cahier_des_charges_V0.2.md | 1NYVbEmxckzsRKTrHu8_lkDtTzwQE1WHV | 10 634 o | 0cb14525…4a5a | oui |
| FormaSwift_Granularisation_V0.1.md | 1-NjhI70NkybGL924psQCnE7t1CbReFKN | 3 835 o | c3f7b252…b286 | oui |
| FormaSwift_Referentiel_pedagogique_V0.1.md | 1I19My1WowA-168luq5EuRqbZfXtlnTIj | 6 265 o | c28159c7…4d4b | oui |
| FormaSwift_Evaluation_Alignement_V0.1.md | 1Qr6RolmukCSooK2pY6vEdJ5ZHb0Dtq8W | 6 321 o | 36b83efa…46c4 | oui |
| FormaSwift_Accessibilite_Accompagnement_V0.1.md | 18w-Zk4h8uR9m6lQS6goQyNhmsSSMpvlJ | 8 419 o | d99c4ebd…b0c2 | oui |
| FormaSwift_Organisation_Multimodale_V0.1.md | 15P4OMMWwq7IIB3vfi9oLPSKXeK9hLJTn | 7 175 o | 9b77f8fd…55a3 | oui |
| FormaSwift_Modele_Donnees_V0.1.md | 1hccR63GULVg9OGjdvLuaOQuFFV-E-Uoh | 8 939 o | 476e3d72…9274 | oui |
| FormaSwift_Exports_Diagrammes_V0.1.md | 1zhFrWtGJUgDtw5Lydcv8MzHwhritjhnc | 9 450 o | e8a45e47…941d | oui |
| INDEX, DECISIONS, BACKLOG, RISQUES, MISSIONS, G1_FAISABILITE, RECETTE, HANDOFF, CHANGELOG | dossier « 00 - Pilotage G0 » 1-Aqy4wGS5NuJoFnhRzEp3ug1ReeXEDjR | | | oui |
| T01_fixture.json | 1-tCmOf-wOawptR5Fh5lJ83gRa_9WLf9z | 3 581 o | non listé | oui |

**Intégrité : non vérifiée octet par octet.** Les fichiers ont été lus par le connecteur Drive sous forme de texte converti, pas téléchargés en binaire : les empreintes SHA-256 de `INDEX.md` n'ont donc pas pu être recalculées. Seules les tailles Drive ont été relevées (aucune comparaison possible avec les tailles de l'INDEX, qui n'en donne pas).

**Fixture** : `fixtures/T01_fixture.json` est une **reconstruction** du fichier Drive (2 663 octets contre 3 581 sur le Drive : mise en forme différente, contenu reproduit). Le contenu a été contrôlé par les tests (somme 120, couverture 3/3, 2 ressources). Pour une copie octet par octet, déposer le fichier original dans `fixtures/`.

## 1 bis. Actifs fournis par FormaSwift

| Actif | Fichiers | Licence |
|---|---|---|
| Manrope v4.504 (The Manrope Project Authors, https://github.com/sharanda/manrope) | `assets/fonts/manrope/Manrope-Regular.ttf`, `Manrope-Bold.ttf` | SIL OFL 1.1, texte dans `assets/fonts/manrope/OFL.txt` (reçu le 30/11/2026) |
| Charte graphique FormaSwift V1.4 (octobre 2026, prototype à valider) | skill `formaswift-charte` : palette, règles de logo et de texte (non copiée en entier) ; logo horizontal : `assets/charte/logos/logo_horizontal_transparent_2400px.png` et `01_formaswift_horizontal_couleur.svg` | Propriété FormaSwift, usage interne ; ne pas redistribuer le logo hors des supports FormaSwift |

## 2. Sources documentaires du dossier « 01 - Sources et références »

Kit « Scénariser sa formation » (DRANE PACA, G. Fosset, juin 2024, v2.1 à 2.3) : 13 fichiers PDF et 1 ZIP présents sur le Drive (dossier 1CssfsCs1e7iyjrDe9CESVH10ffyNkt9P). **Non lus, non copiés** dans ce dépôt. Droits de réutilisation : **non vérifiés** (risque K06). Règle : inspiration méthodologique seulement, aucune reproduction des cartes, illustrations ou textes.

## 3. Références externes citées par les spécifications

| Référence | Lien | Usage | Licence / droits |
|---|---|---|---|
| Biggs (1996), Constructive alignment, Higher Education 32, 347-364 | DOI 10.1007/BF00138871 | Alignement pédagogique | Non vérifié, citation seulement |
| Van Merriënboer, 4C/ID (2021) | https://www.4cid.org/ | Granularisation | Non vérifié |
| Novak et Cañas (IHMC, 2008) | https://cmap.ihmc.us/docs/theory-of-concept-maps.php | Cartes conceptuelles | Non vérifié |
| ABC Learning Design (UCL) | https://abc-ld.org/ | Scénarisation | Non vérifié |
| CAST, UDL Guidelines 3.0 | https://udlguidelines.cast.org/ | Accessibilité | Non vérifié |
| W3C, WCAG 2.2 | https://www.w3.org/TR/WCAG22/ | Référence technique | Conformité non auditée |
| Code du travail L.6313-2, D.6313-3-1, D.6313-3-2 | Légifrance, code.travail.gouv.fr | Règles FOAD, AFEST | Texte officiel, **version à revérifier avant publication** (non revérifié en G1) |
| France compétences, RNCP37275 ; REAC FPA | francecompetences.fr | Référence métier | Non vérifié |
| Taxonomie de Bloom, fiche de l'académie de Lyon | https://sbssa.enseigne.ac-lyon.fr/spip/IMG/pdf/taxonomie_de_bloom-2.pdf | Niveaux et verbes d'action (G2-24) | Indiqué par la direction, **non lu** (adresse injoignable depuis l'environnement, 01/12) ; aucun texte recopié ; droits à vérifier avant de reprendre des textes |
| Anderson et Krathwohl (2001), A Taxonomy for Learning, Teaching, and Assessing (révision de Bloom, 1956) | Ouvrage de référence | Six marches de la version révisée (G2-24) | Connaissance générale de FormaSwift, non rouvert ; citation seulement |
| Taxonomie de Bloom, F. Muller | http://francois.muller.free.fr/diversifier/taxonomi1.htm | Niveaux et verbes d'action (G2-24) | Indiqué par la direction, **non lu** (adresse injoignable depuis l'environnement, 01/12) ; aucun texte recopié ; droits à vérifier avant de reprendre des textes |

Les références juridiques ont été reprises des spécifications sans nouvelle vérification web : aucune règle juridique n'est implémentée dans le code G1.
