# G2-02 : validateurs sur `zod/mini`

Date : 30/11/2026. Branche `g2/zod-mini`. Statut : **accepté techniquement** (spike), non validé par la direction, non audité indépendamment.

## Mission et objectif
Brancher `validate.ts` et `envelope.ts` sur la variante `zod/mini` du schéma (DEC-G1-008), sans changer les tests, et empêcher que Zod complet revienne par un import indirect. Critère du backlog : bundle de base ≤ 100 Ko gzip, tests inchangés.

## Travaux
- `schema.ts` réexporte désormais `schema-mini.ts` sous les noms historiques ; les types sont déduits de la définition mini. L'ancien schéma devient `schema-full.ts`, **référence de test uniquement**.
- Messages personnalisés ajoutés au schéma mini (« identifiant vide », « au moins une variante ») pour reproduire exactement les messages d'erreur.
- Garde `tests/bundle.test.ts` : (1) aucun fichier de production n'importe `zod` ; (2) quatre bundles réels (esbuild, minifiés) ne contiennent aucun module `zod/v4/classic` ; (3) plafonds de poids ; (4) mesures écrites dans `reports/g2-02-bundles.json`.
- Test de parité des messages et chemins d'erreur entre les deux schémas sur 21 cas.

## Résultats mesurés
| Bundle | Avant (G1, Zod complet) | Après (`zod/mini`) |
|---|---|---|
| Carte mentale (interface) | 469 Ko, 98 Ko gzip | 40 Ko, **14 Ko gzip** |
| Persistance (interface) | 468 Ko, 97 Ko gzip | 47 Ko, **15 Ko gzip** |
| Noyau de données (`index.ts`, schéma 0.2, validateurs, calculs, exports JSON) | non mesuré | 53 Ko, **17 Ko gzip** |
| Exports Word et PDF (chargés à la demande) | 2,0 Mo, 650 Ko gzip | 1,6 Mo, 569 Ko gzip |

Le critère (≤ 100 Ko gzip) est atteint avec une grande marge. **Les mesures « avant » viennent de G1 (schéma 0.1) et « après » du schéma 0.2 plus riche** : la comparaison est donc favorable à « avant ».

## Tests
`npm test` : **175 tests, 175 réussis**. Les 152 tests existants n'ont pas été modifiés (une seule édition : l'import de la référence dans `schema-mini.test.ts`). +2 tests de garde, +21 comparaisons de messages. **Deux mutations volontaires** de la garde : (1) un import de `schema-full.ts` ajouté dans `schema.ts` fait échouer le test de poids ; (2) un fichier important `zod` fait échouer le test statique ; code restauré.

## Anomalie trouvée
- La première version de la garde utilisait une expression régulière confuse pour repérer Zod complet ; relue avant usage, simplifiée en `node_modules/zod/v4/classic/` puis validée par mutation. Sans cette mutation, la garde aurait pu ne rien détecter.

## Limites
1. La garde repère les modules `zod/v4/classic` ; elle ne repérerait pas un autre chemin si Zod changeait de structure interne dans une version ultérieure (versions exactes pour l'éviter ; à revérifier à chaque mise à jour).
2. Les plafonds (40 Ko pour le noyau, 100 Ko pour les interfaces) sont des choix du backlog et de ma part, pas des exigences validées.
3. Deux définitions du schéma subsistent (complète et mini) : leur équivalence repose sur les tests actuels (21 cas de messages, 45 cas de verdicts) ; **toute évolution du schéma doit être faite deux fois** tant que `schema-full.ts` est conservé. Option à instruire en G2-03 : supprimer la référence et ne garder que le schéma mini.
4. Les mesures de poids sont celles d'esbuild sur le code du dépôt, pas celles d'une application Next.js réelle (découpage, chargement différé, compression serveur non mesurés).
5. Relecture non indépendante, mêmes réserves qu'en G1.

**Niveau de confiance** : élevé sur l'équivalence de comportement et sur la garde (mutations vérifiées) ; moyen sur les poids annoncés pour une application réelle.

## Prochaine action
Arbitrages G2-00, puis G2-03 (code de production dans `src/`), où la question « une seule définition du schéma » doit être tranchée.
