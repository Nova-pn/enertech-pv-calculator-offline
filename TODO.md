# TODO — Application autonome offline

## Fonctionnalités livrées

- [x] Parcours PV et pompe solaire dans le même espace de projets locaux.
- [x] Catalogue d’équipements et recommandations automatiques conservés.
- [x] Paramètres solaires avancés : azimut, inclinaison, ombrage et profils mensuels.
- [x] Simulation mensuelle : production, consommation, batterie, surplus, déficit, couverture et autoconsommation.
- [x] Graphique mensuel offline en SVG/CSS et indicateurs pédagogiques dans les résultats.
- [x] Analyse économique paramétrable et comparaison de scénarios.
- [x] Mode débutant/expert persisté localement.
- [x] Brouillon automatique local versionné et compatibilité avec anciens projets.
- [x] Confirmation des suppressions, purge explicite des données locales et stockage offline documenté.
- [x] Rapport PDF enrichi avec hypothèses, tableau mensuel, énergie et économie indicative.

## Vérifications réalisées

- [x] `npm test -- --run` : 72 tests réussis, 0 échec.
- [x] `npm run build` : compilation TypeScript, Vite et génération PWA réussies.
- [x] `npm run lint` : 0 erreur ; avertissements historiques non bloquants conservés.
- [x] Les nouvelles formules traitent les valeurs négatives, manquantes et extrêmes sans produire de faux résultats compatibles.
- [x] Aucun appel réseau n’est requis par les nouveaux moteurs ou l’interface avancée.

## Évolutions ultérieures possibles

- Ajouter des profils tarifaires par pays/devise avec données éditoriales contrôlées.
- Ajouter l’export CSV du tableau mensuel et un éditeur de scénarios plus complet.
- Ajouter une étude d’ombrage détaillée par sous-chaîne lorsque des données locales sont disponibles.
