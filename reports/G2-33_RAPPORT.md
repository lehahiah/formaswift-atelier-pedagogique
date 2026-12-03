# G2-33 : import d'un programme, réglages sur deux programmes réels

Date : 03/12/2026. Branche `g2/import-programme-reels` (issue de `main` après la fusion de G2-32). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment (relecture par le même agent).

## Origine
La direction a fourni deux programmes réels « pris au hasard » (une plaquette universitaire sur deux colonnes, un programme d'organisme sur six pages). Ils ne sont pas versionnés ; le banc d'essai `scripts/banc-programme.mts` les lit comme l'application.

## Constat avant correction
- Plaquette sur deux colonnes : colonnes de gauche et de droite mélangées ligne à ligne ; titre « FORMATIONS » ; plan rempli d'informations pratiques ; évaluation absente.
- Programme de six pages : public absent ; rubriques inconnues (« LES PLUS DE CETTE FORMATION », « FORMATRICES ») versées dans les objectifs ; puces « ● » gardées ; horaires « 8h30-12h30 » lus comme durées ; accessibilité et tarif collés au dernier module.

## Corrections
1. **Deux colonnes** : gouttière verticale repérée (au moins 8 lignes, dans le tiers central, sans durées ni trois cellules par ligne, peu de texte qui la traverse) ; la colonne de gauche est lue avant celle de droite. Un tableau n'est pas pris pour des colonnes.
2. **Encadré** de plusieurs lignes seul sur sa rangée : ses lignes sont gardées (ce n'est pas une cellule de tableau).
3. **Rubriques** : intitulés plus variés (public visé « … et prérequis », objectif opérationnels, outils et méthodes mobilisés, méthodes & moyens pédagogiques, évaluation de la formation, modalités d'inscription, qualification des formateurs, formatrices, tarifs 2021/2022, accessibilité…, référente handicap, besoin d'informations) ; une rubrique inconnue en capitales ferme la précédente ; un intitulé sur deux lignes est complété ; deux rubriques de même nature à la suite sont réunies ; une fin de phrase (« formateurs. ») n'est plus une rubrique.
4. **Puces** « ● », « › », « > », « ■ »… reconnues, même suivies d'une tabulation.
5. **Plan** : le « programme détaillé » est préféré au programme résumé ; dans un plan à puces, une ligne sans puce est l'intitulé d'une partie (avec sa suite à la ligne) ; une phrase d'introduction (« 3 modules de 7 heures… ») et une ligne d'horaires ne sont pas des activités.
6. **Horaires** (« 8h30-12h30 », « de 9h00 à 17h00 », « 8H30/12H30 ») jamais pris pour des durées.
7. **Public** écrit en phrase (« Cette formation s'adresse à… ») repris ; textes des mentions recollés (retours à la ligne du document).

## Résultat sur les deux programmes réels
- Plaquette : titre « FORMATION DE FORMATEURS », public, aucun prérequis, 4 objectifs (niveaux de Bloom, 1 verbe à vérifier), plan détaillé en 4 parties et 20 contenus, durée 21 h, horaires, lieu, inscription, tarif, formateurs, méthodes, évaluation, effectif, accessibilité.
- Programme de six pages : titre, public, prérequis, 4 objectifs, 3 modules et 21 contenus, méthodes (avec la liste des supports), évaluation complète, durée, horaires, délai d'accès, tarif, accessibilité.
- Limites qui restent : aucune durée par activité dans ces documents (normal : ils n'en donnent pas ; la répartition est proposée à la relecture) ; formats peu déduits, les contenus étant des thèmes et non des activités.

## Tests
- `tests/programme-import.test.ts` : 5 tests de plus sur un document inventé reproduisant ces mises en page (`PLAQUETTE_CAPITALES`) et sur un PDF synthétique sur deux colonnes, plus un tableau qui ne doit pas être pris pour des colonnes.
- Suite complète : 492 tests sur 39 fichiers, verte trois fois de suite.
