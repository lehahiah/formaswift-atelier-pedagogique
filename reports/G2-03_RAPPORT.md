# G2-03 : projets, import, export et sauvegarde en code de production

Date : 30/11/2026. Branche `g2/production`. Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment. Premier code de production du dépôt.

## Mission et objectif
A01 / F01 : créer, ouvrir, dupliquer, sauvegarder, exporter et importer des projets, dans une application Next.js en export statique (décisions de la direction du 30/11/2026). Acceptation du backlog : T08 et T14.

## Décisions de la direction (formulaire du 30/11/2026, consignées en DEC-G2-004 à 010)
Moteur PDF : react-pdf par défaut et étude de l'impression du navigateur ; écart au modèle V0.1 validé ; Next.js en export statique ; charte V1.4 validée telle quelle ; fixture du Drive conservée ; pas d'italique ; prochain lot : G2-03. J'ai tranché moi-même (annoncé dans le formulaire) : un seul schéma `zod/mini`, domaine dans `src/domain`.

## Travaux réalisés
- **Restructuration** : `src/domain` (ex `spikes/data-model`), `src/storage` (ex `spikes/persistence`) ; schéma Zod complet supprimé ; messages d'erreur en français (langue française seule, 6 Ko gzip). Les spikes importent `src`, jamais l'inverse (garde automatique).
- **Domaine** : `createProject`, `duplicateProject` (remappage de tous les identifiants, seules les clés d'identifiant sont réécrites), `summarizeProject`.
- **Stockage** : suppression annulable (`deleteProject`, `restoreRecord`), demande de persistance du navigateur.
- **Application** (Next.js 16.4.6, export statique, Manrope embarquée, logo officiel) :
  - accueil : reprise des projets (titre, date, nombre de révisions), nouveau projet, exemple (copie indépendante à chaque ouverture), import JSON, duplication, export, suppression avec confirmation et annulation ;
  - fiche projet : titre, besoin et public modifiables avec enregistrement automatique, synthèse, contrôles de conception, export JSON, duplication, rappel d'export, signalement d'une récupération de la révision précédente.
- **Accessibilité de base** : langue, repères, lien d'évitement, un seul h1, libellés, focus visible, dialogues natifs (Échap), messages dans des régions `status` et `alert`.

## Tests
`npm test` : voir le dernier relevé de `reports/g1-vitest.json` (nom historique du fichier). **18 tests de bout en bout** dans Chromium contre l'export statique construit (le test construit l'application) et 10 tests de domaine ; gardes d'indépendance (domaine sans Next.js ni React, `src` sans spikes) et de poids.

Prouvé dans l'application :
- création au clavier seul, persistance après rechargement, nouvelle révision à chaque modification, titre vide refusé sans perte ;
- **T08** : JSON malformé, lien orphelin, somme de contrôle fausse, version inconnue, objet quelconque : refusés, message explicite, **enregistrement strictement identique** (comparaison octet à octet de l'enregistrement IndexedDB) ; fichier de plus de 5 Mo refusé avant lecture ;
- import d'un projet déjà présent : dialogue, Échap annule, « Remplacer » garde la révision précédente, « copie » crée un projet ;
- import d'un export `atelier-0.1` : converti sans perte ;
- export : enveloppe `atelier-0.2` avec somme de contrôle, réimportable à l'identique dans un navigateur vierge ;
- duplication : aucun identifiant partagé, contenu identique ;
- **T14** (projets) : avertissement avec le nombre de révisions, Échap annule, suppression, restauration à l'identique de l'enregistrement complet ;
- récupération : sauvegarde courante altérée, révision précédente restaurée et annoncée ;
- stockage indisponible : message explicite ;
- **aucune requête externe** (vérifiée page par page) ;
- rappel d'export : absent à la création, présent après trois enregistrements sans export, retiré par l'export.

Deux mutations volontaires font échouer les tests : retrait de la vérification de somme de contrôle (T08 échoue) ; restauration qui n'écrit plus (T14 échoue). Code restauré. Une troisième tentative était invalide (le code ne compilait plus, ce qui faisait « sauter » tous les tests sans les faire échouer) : je l'ai remarqué et corrigé avant de conclure.

## Poids
JavaScript de l'export statique, tous fichiers confondus : voir `reports/g2-03-app-bundle.json` (environ 672 Ko minifiés, 207 Ko gzip, **aucun module Zod complet**). **Ce n'est pas le « premier chargement »** d'une page, qui est plus petit, mais je ne l'ai pas mesuré séparément.

## Anomalies et points trouvés en route
- **A-18** : sans Zod complet chargé, `zod/mini` n'a plus de langue par défaut et ses messages deviennent « Invalid input » ; mis au jour par la suppression du schéma complet (un effet de bord de transition masquait le défaut). Corrigé : messages français explicites, testés.
- **A-19** : dans Chromium sans interface, un nom de fichier de téléchargement accentué devient « download ». Cause non établie ; **contournement** : noms de fichier sans accents (le contenu garde ses accents). À vérifier dans un navigateur ordinaire.
- **A-20** : rappel d'export affiché dès la création d'un projet (agaçant, doublon avec l'avertissement permanent) ; seuil de 3 enregistrements.
- **A-21** : texte des champs affiché en gras (héritage du libellé) ; corrigé.
- Erreurs de mes tests : décompte des repères de page (deux `header`), champ obligatoire géré par le navigateur plutôt que par mon message. Le produit était correct.

## Limites
1. **Navigateur** : Chromium seul. Ni Firefox, ni Safari (où l'éviction du stockage est plus agressive, hypothèse non testée), ni lecteur d'écran, ni Word.
2. **Accessibilité** : vérifications automatiques et clavier uniquement ; aucun audit, aucune revendication de conformité.
3. **Périmètre fonctionnel** : l'application gère des projets et leur sauvegarde ; elle ne permet pas encore d'ajouter une compétence, un objectif ou une activité (G2-04 et suivants). La fiche affiche donc des synthèses presque toujours vides pour un projet neuf.
4. **Annulation de suppression** : tient en mémoire tant que la page reste ouverte (affiché dans l'interface) ; après rechargement la suppression est définitive.
5. **Édition simultanée** : deux onglets ouverts sur le même projet s'écrasent mutuellement (dernier enregistrement gagnant), sans avertissement.
6. **Routes** : l'export statique impose `/projet/?id=` ; l'hébergement sous un sous-chemin demanderait un `basePath` (non traité).
7. **Données de test** : projets créés par mes tests ; aucun utilisateur réel ; T11 (test novice) non fait.
8. **Relecture non indépendante.**

## Niveau de confiance
Élevé sur l'intégrité des données (import atomique, révisions, restauration) : testée contre l'application construite, mutations vérifiées. Moyen sur l'ergonomie (jamais vue par un utilisateur) et sur la portabilité navigateur.

## Prochaine action
G2-04 (carte mentale et granularisation en production, T06, T13, T14) : réécrire le modèle de carte du spike dans `src/domain` et l'interface dans `src/app`. À lancer sur votre accord.
