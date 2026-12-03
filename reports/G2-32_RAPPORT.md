# G2-32 : créer un projet à partir d'un programme ou d'un syllabus existant

Date : 03/12/2026. Branche `g2/import-programme` (issue de `main` après la fusion de G2-30 et G2-31). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment (relecture par le même agent).

## Origine
Idée de la direction du 02/12 : le formateur a déjà son syllabus ou son programme et veut l'adapter. Maquette validée, trois réponses : point d'entrée à la création seulement ; mentions préremplies ; formats proposés et modifiables. Décision DEC-G2-026.

## Réalisé
1. **Accueil** : deux choix côte à côte, « Partir de zéro » et « J'ai déjà un programme ou un syllabus » (dépôt ou choix d'un PDF, d'un Word .docx, ou texte collé).
2. **Relecture sur une page** : résumé (objectifs, séquences et activités, mentions, points à vérifier), titre modifiable, public, objectifs à cocher avec niveau de Bloom ou « À vérifier » et « Utiliser la proposition », plan avec format et durée modifiables, « Répartir à parts égales » sur demande, totaux et écart à la durée annoncée, mentions pour la fiche du programme et pour la fiche de la structure (si vide). Barre fixe : « Changer de document », « Créer le projet ».
3. **Projet créé** = version de référence (objectifs, séquences, activités avec durée et format, durée visée, fiche du programme, note interne avec le nom du document). Encart « Votre projet est prêt » : Adapter pour un groupe (ouvre la fenêtre de version), Compléter ce qui manque, Produire les documents.
4. **Domaine** : `programmeImport.ts` (extraction, totaux, répartition, création), `pdfrows.ts` (PDF ligne par ligne), `docxtext.ts` (texte d'un Word). Lecteurs navigateur : `lib/docx.ts`, `readPdfRows` dans `lib/pdf.ts`. Aucune dépendance ajoutée.

## Défauts trouvés par les tests et corrigés
- Dans un PDF sans rectangles de cellules (celui produit par Chromium, comme beaucoup d'exports hors Word), une cellule sur deux lignes devenait deux activités : les lignes d'une même cellule sont maintenant recollées d'après l'écart vertical (plus petit qu'entre deux rangées) ; si tous les écarts sont semblables, rien n'est recollé.
- Le retrait des en-têtes et pieds de page répétés supprimait aussi des lignes du corps qui ne différaient que par un chiffre (« Séquence 1 », « Séquence 2 »…) : limité désormais aux marges haute et basse.
- Un texte collé était noté « Créé à partir du document « texte collé » » : plus de note dans ce cas.

## Tests
- `tests/programme-import.test.ts` (12) : durées et formats, programme rédigé (titre, public, objectifs, verbes peu observables, plan, écart, mentions, date), syllabus en tableau, programme par modules et répartition sur demande, texte sans programme, création valide et éléments décochés, sans mentions, Word (paragraphes, puces, tableau, entités), PDF (cellules, écarts, recollage, écarts égaux, en-têtes).
- `tests/programme-import.browser.test.ts` (7) : deux choix côte à côte ; PDF réel (Chromium) relu, ajusté, créé, encart puis fenêtre « Adapter pour un groupe » ; Word réel (bibliothèque docx) ; texte collé avec décochage, proposition et répartition ; fiche de la structure et « Changer de document » ; fichiers refusés ; téléphone 390 px sans défilement horizontal.
- Suite complète : 487 tests sur 39 fichiers, verte trois fois de suite, garde de poids comprise.
- Au premier passage, 6 tests existants échouaient : leur aide visait « le premier champ de fichier de la page », qui est désormais celui du programme. L'aide vise maintenant le champ « Ouvrir une sauvegarde » par son libellé (application inchangée).

## Vérifié à l'écran
Captures Chromium ordinateur et téléphone : accueil, relecture, encart. Ajustements faits après lecture : texte d'attente du champ de durée coupé (« À saisir »), barre fixe compacte sur téléphone.

## Non fait, limites
Ancien Word (.doc), PDF scanné ; carte des compétences et évaluations non déduites ; essai sur de vrais programmes d'organismes (à faire avec la direction, sans versionner ces documents) ; essai par une vraie personne.
