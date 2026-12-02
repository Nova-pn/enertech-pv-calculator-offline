# Plan — EnerTech PV Calculator autonome offline

## Objectif

Transformer l’application en outil de formation PV/pompe utilisable sans réseau, avec calculs explicites, pédagogie renforcée et résultats vérifiables. Les projets restent sur l’appareil dans IndexedDB/Dexie ; aucun service distant n’est requis.

## Périmètre livré — vague d’amélioration 2026

- Simulation mensuelle sur 12 mois : HSP relatif, consommation, production, batterie, surplus, déficit, couverture solaire, autoconsommation et pertes.
- Paramètres solaires avancés : azimut, inclinaison, ombrage et profil HSP mensuel éditable ; les hypothèses sont présentées comme estimations pédagogiques et non comme météo locale.
- Analyse économique locale : investissement, tarifs achat/injection, maintenance, remplacement, durée, actualisation, VAN, retour simple, CO₂ évité, LCOE côté moteur et comparaison de scénarios.
- Mode débutant/expert persistant localement, validation pédagogique des paramètres solaires et champs avancés masquables.
- Résultats enrichis avec graphique mensuel sans dépendance réseau et indicateurs compréhensibles.
- Brouillon automatique local versionné, compatibilité avec les anciens projets, confirmation des suppressions et purge explicite des données locales.
- Rapport PDF enrichi avec hypothèses d’orientation/ombrage, tableau mensuel, indicateurs énergétiques et économie indicative.
- Tests unitaires des nouveaux moteurs et conservation des catalogues, recommandations automatiques et parcours PV/pompe existants.

## Contraintes conservées

- Fonctionnement PWA/Electron offline, stockage local uniquement, export/import JSON manuel.
- Les choix automatiques restent visibles et applicables manuellement ; ils ne remplacent pas silencieusement une sélection utilisateur.
- Les résultats restent des estimations et doivent être validés par un professionnel avant installation.

## Vérifications

- `npm test -- --run`
- `npm run build`
- `npm run lint`
