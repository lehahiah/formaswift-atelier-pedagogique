# G2-18 : export Word du programme et du syllabus (étape 1)

Date : 01/12/2026. Branche `g2/export-word` (issue de `g2/activites`, elle-même non fusionnée dans `main`). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Demande
Sortir le programme de formation et le syllabus en Word, depuis l'application, avec toutes les mentions.

## Réalisé
- **Export Word** du programme et du syllabus, dans l'espace Export : brouillon (toujours possible) ou pour diffusion (seulement quand toutes les mentions sont renseignées). Génération dans le navigateur, bibliothèque chargée au clic.
- **Un seul modèle de document** pour l'aperçu, l'impression PDF et le Word (refonte de l'aperçu sur ce modèle : aucune différence de contenu entre les trois).
- **Charte V1.4 dans le fichier** : Manrope intégrée, logo en en-tête, titres et en-têtes de tableau turquoise profond, rose en barre seulement, pas d'italique, titres et tableaux natifs, copyright et numéro de page en pied de chaque page.
- **Page de garde** (demande de la direction : oui) : fond officiel de la charte, type de document, titre, date, public ; la mention de copyright est dans le fond de la page de garde et en pied de chaque autre page.
- Trois fichiers d'exemple (valeurs fictives) dans `reports/exemples/` : programme en brouillon, programme prêt à diffuser, syllabus.
- Décision DEC-G2-017.

## Tests
`npm test` : **334 tests, 334 réussis, trois exécutions complètes consécutives**. Ajoutés : 7 sur le modèle (mentions manquantes, concordance avec la liste des mentions, syllabus, retours à la ligne, aucun tiret cadratin, copyright), 5 sur le fichier Word (brouillon et diffusion, titres et tableaux natifs, en-têtes de tableau répétés, aucune italique, copyright et pagination en pied de page, logo et polices intégrés, langue française, rose jamais en texte, **rendu LibreOffice : copyright sur chaque page, texte présent, aucune page vide**) et 4 de bout en bout (téléchargement du brouillon, nom de fichier sans accent, diffusion bloquée puis permise, syllabus, chargement à la demande). Mutation : supprimer le copyright du pied de page fait échouer 2 tests.

## Anomalies trouvées
- Les intertitres étaient d'abord écrits en capitales dans le texte du fichier (« PLAN DÉVELOPPÉ »), ce qui les rendait illisibles à un lecteur d'écran et introuvables à la recherche ; ils sont maintenant en casse normale avec un style en capitales (trouvé par un test).
- Rien d'autre trouvé dans le rendu LibreOffice ; deux pages A4 pour chaque exemple.

## Limites
1. **Fichier non ouvert dans Microsoft Word** : seul LibreOffice a été utilisé (G2-07 reste à faire par une personne). Les polices intégrées et la pagination peuvent différer.
2. **Pas de PDF balisé** : le PDF reste l'impression du navigateur (G2-14).
3. **Pas de table des matières** pour ces deux documents courts.
4. **Reste de G2-18** : le dossier de conception (versions concepteur et apprenant) et la carte dans les documents ne sont toujours produits qu'en essais, pas dans l'application.
5. Chromium seulement ; aucun utilisateur extérieur ; relecture non indépendante.

## Prochaine action
Ouvrir un exemple dans Microsoft Word, puis G2-18 suite (dossier de conception et carte dans l'application).

---

# Étape 2 : dossier de conception (01/12/2026, branche `g2/dossier-conception`)

Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment.

## Réalisé
- Carte « Dossier de conception pédagogique » dans l'espace Export : versions **concepteur** et **apprenant**, aperçu, **Word** (page de garde, carte en image, copyright et pagination en pied de page) et **PDF** par impression.
- Contenu : fiche, alertes et note interne (concepteur seulement), objectifs, **carte et sa version textuelle**, progression, déroulé avec format de chaque activité, ressources, évaluations et critères.
- Décision DEC-G2-018. Deux exemples fictifs : `reports/exemples/dossier-conception-concepteur.docx` et `-apprenant.docx`.

## Tests
`tests/dossier.test.ts` (10 : différences concepteur et apprenant, carte identique à celle de l'application, formats, projet vide, structure du Word, note interne absente de tout le paquet du fichier apprenant, rendu LibreOffice avec copyright sur chaque page) et `tests/dossier.browser.test.ts` (6 : aperçu, deux téléchargements Word, PDF imprimé, chargement à la demande, projet vide). Exécutés trois fois de suite : 16 sur 16 ; suite complète trois fois de suite : 350 sur 350. Carte du Word contrôlée à l'œil (texte en Manrope).

## Anomalies trouvées
- Intertitres rendus en capitales par le style : mes premiers tests cherchaient la casse normale (erreur de test, pas du produit). Le PDF coupe parfois un mot en capitales espacées (« TEX TUELLE ») : tests normalisés.

## Limites
Word non ouvert dans Microsoft Word (LibreOffice seulement) ; PDF non balisé (G2-14) ; carte illisible au-delà de 40 nœuds (version textuelle complète) ; Chromium seul ; relecture non indépendante ; la note interne ne peut être saisie que par import (aucun champ dans l'application).
