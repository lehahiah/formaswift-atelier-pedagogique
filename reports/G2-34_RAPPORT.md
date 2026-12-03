# G2-34 : modalités d'évaluation proposées selon le niveau visé

Date : 03/12/2026. Branche `g2/modalites-evaluation` (issue de `main` après la fusion de G2-33). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment (relecture par le même agent). Décision DEC-G2-027.

## Ce qui change pour le concepteur
- **Espace Activités** : sous chaque évaluation, « Comment évaluer ? » rappelle le niveau visé et propose quatre modalités adaptées (et celles du niveau le plus bas si les objectifs jugés diffèrent). Un clic retient une modalité, un second la retire ; « Autre modalité » permet d'écrire la sienne.
- **Conseil** quand la modalité reste nettement sous le niveau (QCM pour un objectif « Analyser ») : « Remplacer par : Étude de cas », « Ajouter : Étude de cas » ou « Garder « QCM » ». Rien ne bloque ; l'écart reste visible dans l'espace Contrôles.
- **Tableau « Quelle modalité pour quel niveau ? »** : six niveaux, ce que la personne montre, modalités proposées, source.
- **Espace Export** : sous « Modalités d'évaluation », un texte proposé d'après les évaluations, repris en un clic.
- **Programme et dossier concepteur** : modalités indiquées avec les critères.

## Technique
- Schéma `atelier-0.2` inchangé en version : deux champs facultatifs sur l'évaluation (`methods`, `methodsKept`). Les anciens fichiers restent valides.
- Domaine pur `src/domain/assessmentMethods.ts` (correspondance, niveau d'une modalité, propositions, écart, texte du programme). Le niveau d'un objectif reprend la fonction existante `objectiveLevel`.
- Avertissement `EVALUATION_MODALITE_NIVEAU` dans `validate.ts`.
- Interface `src/app/components/AssessmentMethods.tsx` ; proposition de texte dans `ProgrammeEditor.tsx`.

## Tests
- `tests/assessment-methods.test.ts` : 10 tests (correspondance, reconnaissance par mots, propositions, choix sans doublon, écart et conseil, modalité gardée, texte du programme, documents).
- `tests/assessment-methods.browser.test.ts` : 5 tests de bout en bout (choix multiples enregistrés et modalité libre ; conseil, « Remplacer », « Garder » et Contrôles ; tableau ; texte du programme repris ; téléphone 375 px sans défilement horizontal, puces de 44 px).
- Suite complète : 507 tests sur 41 fichiers. Sur quatre exécutions après la dernière modification, un échec isolé d'un test existant sans lien avec ce lot (« un export d'un autre navigateur ou d'une ancienne version (atelier-0.1) s'importe et est converti », `tests/app.browser.test.ts`), dont le message n'a pas été conservé ; ce test est passé 5 fois sur 5 seul, et la suite a ensuite été verte trois fois de suite. À surveiller : s'il se reproduit, il faudra chercher une course entre le message de conversion et la liste des projets.

## Point de vigilance
Garde de poids : le noyau de données passe de 38,2 à 39,4 Ko gzip pour un plafond de 40 Ko. La garde est verte, mais le prochain lot qui ajoute du domaine au noyau devra d'abord alléger (par exemple charger à la demande les textes d'aide de Bloom et des modalités).

## Non fait
Pas de lien entre modalité et format d'activité ; pas d'essai par un utilisateur ; pas de relecture indépendante.
