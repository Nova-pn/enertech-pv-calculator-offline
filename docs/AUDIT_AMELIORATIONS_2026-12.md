# Audit d’amélioration — EnerTech PV Calculator Offline

Date : 2 décembre 2026

## 1. Conclusion rapide

L’application est déjà plus avancée que le document joint ne le laisse penser. Les éléments suivants sont déjà présents :

- deux parcours distincts : dimensionnement PV et dimensionnement de pompe solaire ;
- sauvegarde commune des projets PV et pompe dans IndexedDB ;
- création, ouverture, suppression et liste des projets ;
- export et import JSON de plusieurs projets ;
- génération de rapport PDF ;
- édition de la marque, du titre et des notes du rapport ;
- catalogues de panneaux, batteries, onduleurs, régulateurs, câbles et protections ;
- sélection automatique des équipements directement dans les étapes ;
- avertissements de compatibilité PV, batterie, onduleur, régulateur et chute de tension ;
- fonctionnement offline PWA et packaging Windows installable ;
- tests automatisés du moteur de calcul et de la sauvegarde locale.

Le document joint correspond donc à une bonne vision produit, mais il faut éviter de réimplémenter ce qui existe déjà. Les prochains gains de valeur sont surtout dans la simulation énergétique détaillée, la pédagogie et l’analyse de scénarios.

## 2. État des fonctions proposées

| Fonction suggérée | État actuel | Priorité |
|---|---|---:|
| Assistant étape par étape | Parcours en étapes déjà présent ; aide et progression à renforcer | Haute |
| Validation des valeurs | Avertissements moteur présents ; validation immédiate des champs encore incomplète | Haute |
| Résultats détaillés | Bilan jour/mois/an, PV, batterie, onduleur, régulateur et câblage présents | Haute |
| Simulation mensuelle | Absente | Très haute |
| Profil horaire / autoconsommation | Absent | Haute |
| Orientation et inclinaison | Absentes des paramètres de calcul PV | Haute |
| Ombrage | Absent | Moyenne |
| Plusieurs orientations / MPPT | Absent | Haute |
| Batterie avancée | Dimensionnement de capacité présent ; cycles, durée de vie et comparaison économique absents | Haute |
| Analyse économique | Devis local présent, mais pas de ROI, VAN, LCOE ni scénarios économiques | Très haute |
| Comparaison de scénarios | Absente | Très haute |
| Sauvegarde locale | Présente avec IndexedDB | Déjà réalisé |
| Import/export de projet | Présent en JSON multi-projets | Déjà réalisé |
| Export CSV | Absent | Moyenne |
| Rapport PDF | Présent, mais sans simulation mensuelle, pertes détaillées ni analyse financière | Haute |
| Mode sombre | Absent | Basse à moyenne |
| Mode débutant/expert | Absent | Haute pour la formation |
| Hypothèses et méthode | Partiellement visibles dans les avertissements et le rapport | Haute |

## 3. Améliorations prioritaires recommandées

### Priorité 1 — Simulation mensuelle pédagogique

Ajouter un moteur séparé qui répartit la production annuelle ou la production PV corrigée sur les douze mois à partir d’un profil mensuel configurable. Afficher un graphique avec :

- production PV ;
- consommation ;
- énergie directement autoconsommée ;
- surplus ;
- déficit ;
- charge et décharge de la batterie lorsqu’elle est activée.

Pour rester réellement offline, il faut commencer par des profils mensuels intégrés par défaut, modifiables par l’utilisateur. Il ne faut pas présenter une précision météo artificielle sans base météo locale documentée.

**Valeur : très forte pour les élèves et pour expliquer la différence entre dimensionnement théorique et fonctionnement réel.**

### Priorité 2 — Validation guidée et unités

Créer un composant de validation réutilisable qui affiche l’erreur au niveau du champ, avec la cause et la correction possible. Cas à couvrir :

- valeurs négatives ou nulles lorsqu’elles sont interdites ;
- rendement supérieur à 100 % ;
- HSP irréaliste ;
- tension système non compatible avec la batterie ;
- configuration PV incompatible ;
- courant ou tension dépassant l’équipement ;
- données de catalogue incomplètes ;
- distinction explicite entre W, kW, Wh, kWh, Ah et V.

Ajouter un résumé « À corriger avant de continuer » au-dessus du bouton suivant. Les avertissements existants du moteur doivent rester visibles dans les étapes, pas seulement dans les résultats.

### Priorité 3 — Orientation, inclinaison et ombrage simple

Ajouter trois paramètres pédagogiques :

- orientation/azimut ;
- inclinaison ;
- niveau d’ombrage : aucun, faible, moyen, important.

Commencer avec des facteurs de correction transparents et documentés, plutôt qu’un modèle météo prétendument précis. Afficher séparément les pertes liées à l’orientation, à l’inclinaison et à l’ombrage.

Une deuxième étape pourra gérer plusieurs sous-champs : est, sud-est, sud, sud-ouest et ouest, chacun avec ses panneaux, son inclinaison, son ombrage et son MPPT.

### Priorité 4 — Analyse économique et comparaison

Créer une fonction pure d’analyse financière avec paramètres modifiables :

- investissement initial ;
- coût par équipement ;
- installation et maintenance ;
- tarif d’achat ;
- tarif de rachat du surplus ;
- évolution annuelle du tarif ;
- remplacement de l’onduleur ;
- durée d’analyse ;
- taux d’actualisation ;
- devise et pays.

Calculer au minimum : économies annuelles, revenus du surplus, économies cumulées, année de retour simple, VAN, coût actualisé et coût de revient du kWh. Présenter trois scénarios : pessimiste, central et optimiste.

Le `QuoteBuilder` existant doit rester distinct : il sert au devis commercial, tandis que ce nouveau module servirait à la rentabilité énergétique.

### Priorité 5 — Comparaison de scénarios

Permettre de dupliquer un projet et de sauvegarder plusieurs variantes :

- puissance PV différente ;
- avec ou sans batterie ;
- orientation différente ;
- profils de consommation différents ;
- système simple ou hybride.

Présenter les scénarios côte à côte sur les mêmes indicateurs : production, autoconsommation, autonomie, surplus, coût, retour, CO₂ et nombre d’équipements.

### Priorité 6 — Mode formation débutant/expert

Pour un public d’au moins 45 élèves par groupe, ajouter un sélecteur simple :

**Mode débutant**

- moins de champs visibles ;
- valeurs par défaut expliquées ;
- glossaire court ;
- recommandations automatiques mises en avant ;
- messages « Pourquoi ce résultat ? ».

**Mode expert**

- pertes séparées ;
- limites MPPT ;
- marges ;
- paramètres batterie avancés ;
- profils mensuels et économiques.

Ajouter une mini-aide dans chaque étape et deux ou trois projets d’exemple réinitialisables.

## 4. Fonctions offline à renforcer

La sauvegarde locale et l’import/export JSON sont déjà présents. Les améliorations utiles sont :

1. sauvegarde automatique du brouillon en cours ;
2. bouton « Exporter ce projet » en plus de l’export global ;
3. sauvegarde de sécurité avec date et taille affichées ;
4. validation du schéma JSON avec version et migration ;
5. confirmation avant suppression d’un projet ;
6. bouton « Effacer toutes les données locales » clairement séparé de « Réinitialiser le formulaire » ;
7. affichage permanent de l’état « Données stockées localement » ;
8. contrôle de restauration avant remplacement d’un projet existant.

## 5. Rapport professionnel à améliorer

Le PDF existe déjà et peut devenir un vrai livrable de formation ou de pré-étude. Ajouter progressivement :

- version de l’application et date du calcul ;
- liste des hypothèses ;
- avertissements non résolus ;
- configuration série/parallèle détaillée ;
- pertes par catégorie ;
- graphique mensuel ;
- analyse financière si elle est activée ;
- tableau des scénarios ;
- schéma simplifié du système ;
- signature ou validation de l’installateur ;
- encadré « estimation indicative — à vérifier avant installation ».

## 6. Points techniques à sécuriser

- Ajouter des tests unitaires pour chaque nouvelle formule avant de modifier l’interface.
- Tester les unités avec des valeurs équivalentes en W/kW et Wh/kWh.
- Ajouter des cas de données incomplètes dans chaque catalogue.
- Vérifier que les recommandations automatiques ne remplacent jamais silencieusement un choix manuel.
- Conserver une trace de la méthode et des facteurs utilisés dans le PDF.
- Éviter de calculer une production météo détaillée sans données locales ou profil explicitement choisi.
- Ajouter un identifiant de version de schéma pour les projets sauvegardés.

## 7. Roadmap concrète proposée

### Version 1.1 — Priorité formation

- validation guidée des champs ;
- mode débutant/expert ;
- sauvegarde automatique du brouillon ;
- simulation mensuelle avec profils intégrés ;
- graphique production/consommation ;
- amélioration du PDF avec hypothèses et avertissements ;
- tests et messages d’unités.

### Version 1.2 — Priorité étude et décision

- orientation, inclinaison et ombrage simple ;
- autoconsommation et surplus ;
- analyse économique ;
- trois scénarios économiques ;
- comparaison de projets ;
- export CSV.

### Version 2.0 — Priorité expertise

- plusieurs orientations et MPPT ;
- profils horaires ;
- import de consommation CSV ;
- simulation avancée de batterie ;
- suivi production estimée/réelle ;
- micro-onduleurs, optimiseurs et systèmes de secours.

## 8. Recommandation finale

Je recommande de commencer par le lot suivant, dans cet ordre :

1. validation guidée et résumé des incohérences ;
2. simulation mensuelle offline avec graphique ;
3. mode débutant/expert ;
4. rapport PDF enrichi ;
5. analyse économique et comparaison de scénarios ;
6. orientation, inclinaison et ombrage ;
7. plusieurs orientations et profils horaires.

Ce lot améliore immédiatement la formation, la fiabilité et la compréhension sans introduire tout de suite un modèle météo complexe ou des données externes incompatibles avec le fonctionnement offline.
