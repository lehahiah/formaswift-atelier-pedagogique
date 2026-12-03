# G2-35 : noyau de données allégé, test instable corrigé

Date : 03/12/2026. Branche `g2/noyau-allege` (issue de `main` après la fusion de G2-34). Statut : **accepté techniquement**, non audité indépendamment (relecture par le même agent). Lot technique : aucun changement visible pour l'utilisateur.

## Pourquoi
Après G2-34, le noyau de données pesait 39,4 Ko gzip pour un plafond de 40 Ko : le prochain lot qui ajoute des règles l'aurait dépassé.

## Ce qui a été fait
1. **Taxonomie de Bloom en deux fichiers.** `src/domain/bloom.ts` garde les six marches, leurs noms et leurs verbes, et les règles (verbe reconnu, marche d'un objectif). Les textes d'aide (définition, question, preuve, phrase d'aide, hésitation de chaque marche ; sens et exemple de chaque verbe ; aide-mémoire SMART) passent dans `src/domain/bloomGuide.ts`, chargé seulement par la fenêtre de choix du verbe. Les marches et les verbes n'existent qu'à un endroit (`bloom.ts`) ; l'aide les complète. Contenu vérifié identique à l'original, champ par champ.
2. **Résultat** : noyau à 36,5 Ko gzip (au lieu de 39,4), soit 3,5 Ko de marge. La garde de poids vérifie en plus que `bloomGuide.ts` n'entre jamais dans le noyau ; essai fait en le réintroduisant volontairement : la garde échoue comme prévu.
3. **Test instable corrigé à la racine.** Le test « un export d'un autre navigateur ou d'une ancienne version (atelier-0.1) s'importe et est converti » avait échoué deux fois (G2-34, puis ce lot). Cause : après un import, l'accueil affichait le message de réussite avant de recharger la liste des projets ; le test lisait la liste dès le message. Correction dans l'application : la liste est rechargée d'abord, le message ensuite (même correction pour la duplication). Preuve : en ralentissant volontairement le rechargement, l'ancien ordre fait échouer le test exactement comme lors des échecs observés (liste vide), le nouvel ordre le fait passer. Le test lui-même n'a pas été modifié.

## Tests
- `tests/bloom.test.ts` : un test de plus (l'aide reprend exactement les marches et les verbes du noyau ; sens et exemple de chaque verbe).
- `tests/bundle.test.ts` : contrôle que les textes d'aide restent hors du noyau.
- Suite complète : 508 tests sur 41 fichiers, verte trois fois de suite après la correction.
