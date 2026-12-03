# G2-36 : copier le document ou une partie

Date : 03/12/2026. Branche `g2/copier-documents` (issue de `main` après la fusion de G2-35). Statut : **accepté techniquement**, non audité indépendamment (relecture par le même agent). Décision DEC-G2-028.

## Pourquoi
Point « ensuite » de l'audit d'ergonomie : reprendre un document ou une partie dans Word, Google Docs ou un champ simple (catalogue, site, logiciel de gestion) sans retaper.

## Ce qui a été fait
1. **Espace Export** : encart « Reprendre dans un autre logiciel » avec le bouton « Copier le document », pour le programme et le syllabus ; même bouton dans les dossiers concepteur et apprenant (grisé tant que le dossier est vide).
2. **Aperçu** : bouton « Copier cette partie » à côté de chaque intertitre. Il apparaît au survol ou au clavier ; sur téléphone et tablette, il est toujours visible (bouton rond de 44 px, nom complet lu par les lecteurs d'écran : « Copier la partie « Objectifs » »).
3. **Contenu copié** (`src/domain/clipboard.ts`, domaine pur hors du noyau) : HTML propre et texte simple ; mentions absentes « [À compléter : …] » ; pied (copyright) sur le document entier seulement ; carte remplacée par sa version textuelle.
4. **Message** (annoncé aux lecteurs d'écran) : ce qui a été copié, où le coller, nombre de mentions entre crochets ; en cas d'échec, la marche à suivre à la main. Il disparaît après 8 secondes et n'apparaît pas à l'impression.

## Tests
- `tests/clipboard.test.ts` (7) : découpage en parties, HTML sans classe ni largeur fixe ni couleur de l'écran, listes imbriquées, texte simple et tableaux, mentions entre crochets et comptées, pied sur le document entier seulement, pas de dessin dans le dossier.
- `tests/clipboard.browser.test.ts` (5, Chromium, lecture réelle du presse-papiers) : copie du document, copie d'une partie (survol et clavier), syllabus et dossier, presse-papiers refusé, téléphone (boutons visibles de 44 px, pas de défilement horizontal).
- Suite complète : 520 tests, verte trois fois de suite. Noyau de données inchangé (36,5 Ko gzip).
- Collage du syllabus copié dans LibreOffice : styles Titre 1 et Titre 2, trois tableaux, mentions entre crochets visibles.

## Non testé
Microsoft Word, Google Docs, Safari, Firefox, lecteur d'écran réel.
