# G2-31 : versions adaptées à un groupe

Date : 02/12/2026. Branche `g2/versions-groupe` (issue de `g2/ergonomie-rapide`, non fusionnée). Statut : **accepté techniquement**, non validé par la direction, non audité indépendamment (relecture par le même agent).

## Origine
Demande de la direction du 02/12 : après l'analyse des besoins, le formateur modifie l'ordre, le niveau, la répartition de son déroulé. Cadrage : versions dans le même projet ; ordre et durées, activités, formats, lieux, évaluations, niveau visé ; écarts calculés et justifiés ; analyse des besoins en texte libre. Décision DEC-G2-025.

## Réalisé
1. **Domaine** `src/domain/versions.ts` : création d'une version (copie reliée à ses originaux), vue réduite à une version, report des modifications, écarts calculés (ordre, durée, ajout, retrait, format, lieu, intitulé, objectifs travaillés, évaluation et critères, niveau visé), justification par écart, besoins, renommage, niveau par objectif, suppression, résumé pour les documents.
2. **Écran** : sélecteur « Version : Référence, Groupe…, + Adapter pour un groupe » (Activités ; Vue d'ensemble, Contrôles et Export dès qu'une version existe) ; fenêtre de création (nom, analyse des besoins) ; panneau « Adaptation au groupe » (besoins, durée de la version comparée à la référence, niveau visé par objectif, écarts avec un champ « Pourquoi ? », suppression avec confirmation et « Annuler »). Aide de l'espace Activités complétée.
3. **Documents** : mention « Version adaptée » sous « Établi par » (aperçu, impression, Word, page de garde et nom du fichier Word) ; section « Adaptations au groupe » dans le syllabus et le dossier concepteur seulement.
4. **Correction au passage** : les documents et la vue d'ensemble ne mélangent plus les déroulés de plusieurs variantes (ils lisaient toutes les activités du projet).

## Simplification après retour de la direction
Consigne du 02/12 : « Faciliter le parcours. Ne pas compliquer les étapes sans besoin. Faciliter la personnalisation. Guider. »
- Fenêtre de création réduite à un champ prérempli (« Groupe 1 ») : Entrée suffit.
- Panneau réorganisé en trois étapes guidées (Notez les besoins, Modifiez le déroulé, Dites pourquoi) avec coches et étape suivante signalée.
- Cinq raisons courantes cliquables sous chaque écart (niveau du groupe, temps disponible, besoin de pratique, demande du commanditaire, contraintes de lieu ou de matériel) ; texte libre toujours possible.
- Facultatif replié : niveau visé, renommage, suppression. Indication d'usage à côté du bouton tant qu'il n'existe aucune version.
- Principe ajouté aux principes produit de `AGENTS.md`.

## Anomalie existante corrigée
`duplicateVariant` sans identifiant imposé refusait toujours l'identifiant qu'il venait de générer (« déjà utilisé ») : la duplication de variante ne marchait qu'avec un identifiant fourni, ce que faisaient tous les tests existants. Trouvé par les nouveaux tests ; corrigé.

## Tests
- `tests/versions.test.ts` (17) : création et liens, vue valide, référence intacte après modification, aller-retour sans perte, chaque type d'écart avec son texte exact, échange de deux activités signalé une seule fois, justification et retrait, niveau visé, refus sur la référence, suppression qui rend le projet d'origine à l'identique, relecture du fichier enregistré, documents (mention, section, apprenant et programme sans les écarts, référence sans mention, espaces insécables).
- `tests/versions.browser.test.ts` (8) : création en un clic avec un seul champ prérempli et facultatif replié, guide qui avance jusqu'à la raison choisie en un clic (saisie des besoins non interrompue), création, écart et justification enregistrés avec la référence intacte, retour à la référence, niveau visé, aperçu programme et syllabus puis Word (texte du fichier vérifié), suppression puis « Annuler », téléphone sans défilement horizontal.
- Suite complète : 468 tests sur 37 fichiers, verte trois fois de suite, garde de poids comprise.

## Vérifié à l'écran
Captures Chromium ordinateur (1280 px) et téléphone (390 px) : fenêtre de création, panneau, aperçu du syllabus. Ajustements faits après lecture : écart de durée en « +30 min » au lieu de « +0 h 30 », espaces insécables dans les guillemets des écarts.

## Non fait, limites
Réordonner les séquences ; comparer deux versions entre elles ; essai par une vraie personne ; ouverture du Word dans Microsoft Word. Lot suivant proposé : importer un programme ou un syllabus existant (Word, PDF) pour créer la référence.
