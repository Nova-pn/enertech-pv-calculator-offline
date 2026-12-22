# Cahier des charges
## EnerTech PV Calculator — application photovoltaïque locale, hors ligne et commerciale

**Version :** 1.0 — 29 novembre 2026  
**Périmètre :** application Web/PWA installable sur téléphone et ordinateur, avec stockage local des projets et génération locale de devis et rapports PDF.  
**Dépôt de référence :** `Nova-pn/enertech-pv-calculator-offline`  
**Statut :** document de cadrage avant les prochaines évolutions.

---

## 1. Présentation du projet

EnerTech PV Calculator est une application de dimensionnement photovoltaïque destinée aux techniciens, installateurs, étudiants, bureaux d’études et vendeurs de solutions solaires, en particulier dans les contextes où la connexion Internet est limitée ou instable.

L’application doit permettre de saisir les informations d’un projet, d’analyser les consommations électriques, de sélectionner des équipements, de calculer une configuration photovoltaïque cohérente, de conserver les projets sur l’appareil de l’utilisateur, de préparer un devis commercial et de générer des documents PDF exploitables par le technicien et son client.

La version de référence est conçue comme une application autonome :

- aucun compte utilisateur n’est nécessaire ;
- aucune authentification Supabase ne fait partie du parcours utilisateur ;
- aucun projet ne doit être envoyé automatiquement vers un cloud ;
- les données sont stockées dans le téléphone ou l’ordinateur de l’utilisateur ;
- l’application doit rester utilisable hors ligne après chargement ou installation ;
- les sauvegardes sont contrôlées manuellement par l’utilisateur grâce à l’export/import JSON ;
- la licence commerciale n’est pas active dans la version actuelle et ne doit pas être réintroduite sans décision explicite.

---

## 2. Objectifs généraux

### 2.1 Objectif principal

Fournir un outil local fiable permettant de passer de la saisie d’un besoin énergétique à un résultat de dimensionnement, puis à un devis commercial complet et à un rapport PDF partageable.

### 2.2 Objectifs fonctionnels

L’application devra permettre de :

1. créer un projet photovoltaïque ;
2. renseigner le client, le lieu et les caractéristiques de l’installation ;
3. saisir les appareils et leurs consommations ;
4. calculer les besoins énergétiques journaliers, mensuels et annuels ;
5. dimensionner le champ photovoltaïque ;
6. dimensionner la batterie ;
7. dimensionner l’onduleur ou le convertisseur hybride ;
8. dimensionner le régulateur lorsque l’architecture le nécessite ;
9. dimensionner le câblage et les protections ;
10. sélectionner des équipements dans les catalogues embarqués ;
11. enregistrer automatiquement les projets localement ;
12. modifier, consulter, dupliquer et supprimer les projets ;
13. exporter et importer les projets en JSON ;
14. générer un rapport PDF de dimensionnement ;
15. générer un devis commercial local complet ;
16. éditer les lignes, les quantités et les prix du devis ;
17. appliquer les frais, remises et taxes ;
18. exporter le devis en PDF ;
19. utiliser l’application en français et en anglais au minimum ;
20. utiliser l’application sur mobile et ordinateur avec une interface responsive ;
21. continuer à fonctionner sans connexion Internet après mise en cache ou installation.

### 2.3 Objectifs commerciaux

L’application doit aider le vendeur ou l’installateur à :

- produire rapidement une proposition technique ;
- transformer un dimensionnement en offre commerciale ;
- présenter un prix clair au client final ;
- conserver l’historique local de ses projets ;
- travailler sur chantier sans dépendre d’un réseau ;
- partager un rapport ou un devis par fichier PDF ;
- vendre ultérieurement l’application comme outil autonome.

---

## 3. État actuel de référence

La base existante comprend déjà les éléments suivants :

### 3.1 Socle technique

- React avec TypeScript ;
- Vite ;
- React Router avec `HashRouter` ;
- PWA avec service worker ;
- IndexedDB via Dexie pour les projets ;
- stockage local de certains réglages d’interface ;
- Vitest pour les tests ;
- Oxlint pour l’analyse statique ;
- génération PDF locale avec jsPDF et AutoTable ;
- Capacitor Android ;
- configuration Electron pour les plateformes desktop.

### 3.2 Fonctionnalités déjà présentes

- parcours de dimensionnement par étapes ;
- informations générales du projet ;
- appareils et consommations ;
- paramètres solaires ;
- batterie ;
- onduleur ou architecture hybride ;
- régulateur ;
- câblage et protections ;
- résultats de calcul ;
- catalogue d’équipements embarqué ;
- stockage local des projets ;
- export/import JSON ;
- rapport PDF local ;
- interface multilingue ;
- mode hors ligne ;
- module de devis commercial local.

### 3.3 Module devis déjà réalisé

Le module de devis est intégré à l’écran des résultats. Il comprend :

- préremplissage à partir des équipements sélectionnés ;
- lignes pour panneaux, batteries, onduleur, régulateur, câbles et protections ;
- modification de la désignation ;
- modification de la quantité ;
- modification du prix unitaire ;
- ajout de lignes manuelles ;
- suppression de lignes ;
- main-d’œuvre ;
- transport ;
- remise ;
- taxe ;
- calcul du sous-total et du total général ;
- devise initiale FCFA/XOF ;
- sauvegarde locale du brouillon ;
- export PDF local.

### 3.4 Vérifications déjà réalisées

À la date de ce cahier des charges :

- `npm test` : 5 fichiers de tests, 60 tests réussis, 0 échec ;
- `npm run build` : réussi ;
- `npm run lint` : 0 erreur et 0 avertissement ;
- le retrait de la partie licence a été vérifié ;
- le commit de retrait de licence a été poussé sur GitHub sous le hash `955aa2bcc50b4d33329af23d7dfb71ad430bd9da`.

Les avertissements de taille de bundle ou de syntaxe CSS signalés par l’outil de build ne bloquent pas la compilation, mais feront partie des améliorations techniques possibles.

---

## 4. Périmètre fonctionnel détaillé

## 4.1 Accueil et navigation

### Exigences

L’écran d’accueil doit :

- expliquer brièvement la fonction de l’application ;
- proposer de commencer un nouveau dimensionnement ;
- permettre d’accéder aux projets enregistrés ;
- permettre d’accéder au répertoire des fournisseurs si cette fonction est conservée ;
- permettre d’accéder à la page À propos ;
- afficher clairement le mode hors ligne lorsque cela est pertinent ;
- ne pas demander de compte ni de connexion ;
- ne pas bloquer l’utilisateur derrière un écran de licence dans la version actuelle.

### Navigation

La navigation doit rester utilisable :

- au doigt sur écran mobile ;
- à la souris ;
- au clavier ;
- avec un écran de petite largeur ;
- avec les boutons précédent et suivant du parcours ;
- avec un accès direct aux résultats lorsqu’un projet est déjà ouvert.

---

## 4.2 Gestion des projets

### Création

L’utilisateur doit pouvoir créer un projet à partir d’un bouton ou du parcours de démarrage.

Chaque projet doit recevoir :

- un identifiant unique et stable ;
- un nom de projet ;
- une date de création ;
- une date de modification ;
- les informations client ;
- les données de consommation ;
- les paramètres de dimensionnement ;
- les équipements sélectionnés ;
- les résultats calculés ;
- les données nécessaires à la reconstruction du devis.

### Modification

L’utilisateur doit pouvoir reprendre un projet existant et modifier :

- les informations générales ;
- les appareils ;
- les consommations ;
- la localisation ;
- l’architecture système ;
- la tension ;
- les paramètres solaires ;
- les paramètres de batterie ;
- les équipements sélectionnés ;
- les paramètres de câblage ;
- le devis associé.

Chaque modification importante doit mettre à jour la date de modification sans changer l’identifiant du projet.

### Consultation

La liste des projets doit afficher au minimum :

- le nom du projet ;
- le client ;
- la localisation si disponible ;
- la date de modification ;
- le statut ou la présence de résultats ;
- une action d’ouverture ;
- une action de duplication ;
- une action de suppression.

### Suppression

La suppression doit :

- demander une confirmation explicite ;
- supprimer le projet du stockage local ;
- ne pas supprimer automatiquement les autres projets ;
- ne pas supprimer un fichier JSON déjà exporté ;
- informer l’utilisateur du résultat.

Une récupération après suppression ne sera possible que si l’utilisateur dispose d’un export JSON ou d’une autre copie manuelle.

### Robustesse

La sauvegarde doit être locale et tolérer :

- une fermeture inattendue du navigateur ;
- une perte temporaire de connexion ;
- un rechargement de la page ;
- une réouverture de l’application ;
- un passage en arrière-plan sur téléphone.

---

## 4.3 Saisie des appareils et consommations

L’utilisateur doit pouvoir saisir plusieurs appareils avec au minimum :

- désignation ;
- puissance nominale ;
- puissance de démarrage ;
- quantité ;
- durée quotidienne d’utilisation ;
- coefficient ou facteur de charge ;
- indication de démarrage important lorsque nécessaire.

L’interface doit calculer ou afficher :

- la puissance nominale totale ;
- la puissance de démarrage totale ;
- l’énergie quotidienne ;
- l’énergie mensuelle ;
- l’énergie annuelle.

### Validation

Les champs doivent contrôler :

- les valeurs numériques ;
- les valeurs positives ;
- les quantités entières lorsque nécessaire ;
- les durées raisonnables ;
- les champs obligatoires ;
- les valeurs impossibles ou incohérentes.

Les messages doivent être compréhensibles par un technicien et non par un développeur uniquement.

---

## 4.4 Dimensionnement photovoltaïque

Le moteur de calcul existant doit être conservé sans modification non validée des formules.

Le parcours doit exploiter les paramètres disponibles :

- énergie à couvrir ;
- heures solaires de pointe ;
- rendement global ;
- marge de dimensionnement ;
- puissance unitaire du panneau ;
- configuration série/parallèle lorsque disponible ;
- tension du système ;
- contraintes des équipements sélectionnés.

L’interface doit présenter :

- la puissance PV théorique nécessaire ;
- la puissance installée ;
- le nombre de panneaux ;
- la configuration retenue ;
- les incompatibilités éventuelles ;
- les avertissements techniques.

Une configuration incompatible ne doit pas être présentée comme validée.

---

## 4.5 Dimensionnement des batteries

L’utilisateur doit pouvoir sélectionner ou modifier :

- la technologie ;
- la capacité nominale ;
- la tension ;
- le nombre d’unités ;
- l’autonomie souhaitée ;
- la profondeur de décharge ;
- le rendement de batterie.

L’interface doit afficher :

- l’énergie nécessaire ;
- la capacité nécessaire ;
- la capacité retenue ;
- le nombre de batteries ;
- la cohérence de la configuration ;
- les alertes lorsque la configuration doit être corrigée.

---

## 4.6 Onduleur, convertisseur hybride et régulateur

L’application doit différencier les architectures prévues par le moteur :

- système simple ;
- système hybride ;
- autres architectures existantes dans le catalogue.

Elle doit présenter :

- la puissance nominale totale ;
- la puissance de démarrage ;
- la puissance minimale recommandée ;
- l’équipement sélectionné ;
- la compatibilité avec le système ;
- les caractéristiques essentielles.

Pour le régulateur, lorsque requis :

- calculer le courant théorique ;
- calculer le courant recommandé ;
- tenir compte du type de régulateur ;
- afficher le calibre retenu ;
- signaler toute incompatibilité.

---

## 4.7 Câblage et protections

L’utilisateur doit pouvoir renseigner :

- la longueur de câble ;
- la section souhaitée ou recherchée ;
- la chute de tension maximale visée ;
- les protections DC ;
- les contraintes de l’installation.

L’application doit afficher :

- la section retenue ;
- les pertes ou la chute de tension lorsque calculées ;
- le calibre de protection ;
- les avertissements en cas de valeur insuffisante ;
- les équipements retenus pour alimenter le devis.

---

## 4.8 Catalogues d’équipements

Les catalogues embarqués doivent rester utilisables hors ligne.

Ils doivent permettre de rechercher et sélectionner :

- panneaux ;
- batteries ;
- onduleurs ;
- convertisseurs hybrides ;
- régulateurs ;
- câbles ;
- disjoncteurs ;
- fusibles ;
- protections et accessoires disponibles.

Chaque équipement doit comporter, selon son type :

- marque ;
- modèle ;
- catégorie ;
- puissance ;
- tension ;
- courant ;
- capacité ;
- technologie ;
- caractéristiques utiles au calcul ;
- informations destinées au devis.

### Évolutions possibles

Une future version pourra ajouter un éditeur de catalogue local permettant au vendeur de :

- créer un équipement ;
- modifier son prix indicatif ;
- désactiver une référence ;
- importer un catalogue CSV/JSON ;
- exporter son catalogue.

Cette fonction devra rester distincte du moteur de calcul afin d’éviter de modifier accidentellement les formules ou les contraintes techniques.

---

## 4.9 Module de devis commercial

### Finalité

Le module de devis transforme les résultats techniques en proposition commerciale exploitable.

### Préremplissage

Les lignes initiales doivent provenir des sélections et quantités du dimensionnement :

- panneaux ;
- batteries ;
- onduleur ;
- convertisseur hybride ;
- régulateur ;
- câbles ;
- protections ;
- accessoires disponibles.

### Modification des lignes

Chaque ligne doit permettre de modifier :

- la désignation ;
- la référence ;
- la quantité ;
- le prix unitaire ;
- l’unité ;
- la note éventuelle.

### Lignes manuelles

L’utilisateur doit pouvoir ajouter :

- une prestation ;
- un accessoire ;
- une livraison ;
- une étude ;
- une installation ;
- une maintenance ;
- toute autre ligne commerciale.

Il doit pouvoir supprimer une ligne non retenue sans modifier le résultat de dimensionnement.

### Frais et calculs

Le devis doit gérer :

- sous-total des équipements ;
- main-d’œuvre ;
- transport ;
- autres frais ;
- remise en pourcentage ou montant selon le modèle retenu ;
- taxe en pourcentage ou montant selon le modèle retenu ;
- total net ;
- total toutes taxes comprises si la taxe est activée.

Tous les calculs doivent être déterministes et testés.

### Devise

La devise initiale est :

- XOF ;
- affichage FCFA lorsque l’interface l’exige.

Une future évolution pourra proposer d’autres devises, mais cette fonction ne doit pas modifier les montants déjà enregistrés sans action explicite.

### Données du devis

Un devis doit pouvoir contenir :

- numéro de devis ;
- date ;
- durée de validité ;
- nom de l’entreprise ;
- téléphone ;
- adresse ;
- identifiants fiscaux éventuels ;
- client ;
- adresse d’installation ;
- conditions de paiement ;
- délai d’exécution ;
- notes et réserves ;
- lignes détaillées ;
- totaux.

Les champs d’entreprise pourront être ajoutés progressivement dans une configuration locale.

---

## 4.10 Rapports PDF

### Rapport technique

Le rapport PDF doit pouvoir présenter :

- identité du projet ;
- client ;
- date ;
- hypothèses principales ;
- bilan de consommation ;
- appareils ;
- paramètres solaires ;
- panneaux ;
- batteries ;
- onduleur ;
- régulateur ;
- câblage ;
- protections ;
- résultats ;
- avertissements ;
- réserves techniques ;
- pied de page EnerTech.

### Devis PDF

Le devis PDF doit pouvoir présenter :

- identité du vendeur ;
- identité du client ;
- numéro et date du devis ;
- tableau des lignes ;
- quantités ;
- prix unitaires ;
- montants ;
- main-d’œuvre ;
- transport ;
- remise ;
- taxe ;
- total ;
- conditions ;
- signature ou zone de validation si retenue.

### Contraintes hors ligne

La génération doit fonctionner sans appel serveur et sans téléchargement externe obligatoire.

En cas d’échec, le message doit distinguer :

- espace de stockage insuffisant ;
- permission de téléchargement refusée ;
- problème de navigateur ;
- problème de génération ;
- problème de partage natif ;
- problème de fichier temporaire sur Android ou desktop.

---

## 4.11 Export et import des données

### Export

L’utilisateur doit pouvoir exporter :

- un projet ;
- plusieurs projets ;
- éventuellement les réglages locaux non sensibles ;
- le devis associé lorsqu’il est lié au projet.

Le fichier doit contenir :

- une version de format ;
- les données du projet ;
- les dates ;
- l’identifiant ;
- les résultats ;
- le devis ;
- les métadonnées nécessaires à la restauration.

### Import

L’import doit :

- vérifier que le fichier est du bon type ;
- valider la structure minimale ;
- refuser un fichier incomplet ou corrompu ;
- éviter l’écrasement silencieux d’un projet existant ;
- proposer une stratégie en cas d’identifiant déjà présent ;
- conserver les anciennes données lorsque l’utilisateur choisit une copie ;
- afficher le nombre de projets importés et ignorés.

### Compatibilité

Le format JSON devra être versionné afin de permettre une migration locale future sans dépendre d’un serveur.

---

## 4.12 Multilingue et accessibilité

### Langues minimales

- français ;
- anglais.

Les langues déjà présentes dans le projet pourront être conservées si elles restent correctement traduites :

- espagnol ;
- arabe ;
- swahili.

### Exigences d’accessibilité

- labels associés aux champs ;
- contraste suffisant ;
- focus visible ;
- navigation clavier ;
- textes redimensionnables ;
- boutons suffisamment grands sur mobile ;
- messages d’erreur lisibles ;
- unités toujours visibles ;
- pas d’information transmise uniquement par la couleur ;
- support raisonnable des lecteurs d’écran.

---

## 4.13 PWA, Android et ordinateurs

### PWA

La PWA doit :

- proposer l’installation depuis un navigateur compatible ;
- mettre en cache les ressources nécessaires ;
- fonctionner après perte de connexion ;
- afficher un état hors ligne compréhensible ;
- gérer les mises à jour du service worker ;
- ne pas effacer les projets lors d’une mise à jour ;
- afficher un message lorsqu’une nouvelle version est disponible.

### Android

Le package Android doit :

- ouvrir l’application sans écran blanc ;
- conserver les données locales ;
- gérer la génération ou le partage PDF selon les permissions disponibles ;
- afficher un message clair lorsque le système refuse l’écriture ;
- être testé sur plusieurs versions Android si possible.

### Desktop

Les packages desktop prévus sont :

- Windows ;
- macOS ;
- Linux.

Chaque package doit :

- démarrer l’application ;
- charger les ressources locales ;
- conserver les projets dans son espace local ;
- générer le PDF ;
- permettre le choix ou l’ouverture du fichier exporté ;
- expliquer les blocages de signature ou de permission du système.

La distribution de packages signés nécessitera ultérieurement des certificats et comptes développeur propres à chaque plateforme. Cette contrainte ne concerne pas le fonctionnement du code Web/PWA lui-même.

---

## 5. Architecture technique cible

### 5.1 Principes

- privilégier le fonctionnement local ;
- ne pas ajouter de backend pour une fonction qui peut être locale ;
- séparer le moteur de calcul de l’interface ;
- séparer les projets, les devis, les catalogues et les exports ;
- conserver des types TypeScript explicites ;
- ne pas modifier les formules sans tests de non-régression ;
- rendre les erreurs compréhensibles ;
- versionner les formats de données locales.

### 5.2 Organisation recommandée

```text
src/
  components/       Interface et composants métier
  context/          États applicatifs locaux
  data/             Catalogues embarqués et fournisseurs
  engine/           Formules et calculs photovoltaïques
  i18n/             Traductions
  lib/              Stockage, import/export, utilitaires
  pdf/              Rapports PDF
  quote/            Moteur et modèle du devis
  pages/            Écrans et routes
  types/            Types partagés
```

### 5.3 Stockage local

IndexedDB/Dexie reste le stockage principal des projets.

Les devis peuvent être :

- intégrés aux données du projet ;
- conservés dans une table séparée avec référence au projet ;
- ou stockés en brouillon local selon le besoin d’évolution.

La décision définitive devra préserver :

- la récupération après fermeture ;
- l’isolation entre projets ;
- les dates ;
- l’export/import ;
- la compatibilité future.

### 5.4 Réseau

Aucun appel réseau ne doit être nécessaire pour :

- créer un projet ;
- enregistrer une modification ;
- calculer un dimensionnement ;
- préparer un devis ;
- générer un PDF ;
- exporter un projet.

Les seules connexions éventuelles devront être liées à des fonctions explicitement optionnelles et documentées, jamais à la sauvegarde obligatoire des données métier.

---

## 6. Données PVGIS, PVsyst et bases externes

Cette évolution n’est pas intégrée dans la version actuelle.

### 6.1 PVGIS

Une future étude pourra examiner l’utilisation de données publiques ou téléchargeables de potentiel solaire, sous réserve de :

- vérifier les conditions d’utilisation ;
- identifier les formats disponibles ;
- définir les zones couvertes ;
- mesurer la taille des fichiers ;
- prévoir une mise à jour manuelle ;
- ne pas rendre l’application dépendante d’un proxy permanent.

### 6.2 PVsyst

Il ne faut pas copier une base propriétaire ou un fichier soumis à licence sans autorisation claire.

Toute intégration future devra distinguer :

- données réellement libres ;
- données publiques ;
- données sous licence ;
- formats propriétaires ;
- résultats importés par l’utilisateur ;
- compatibilité technique sans prétendre à une intégration officielle.

### 6.3 Décision attendue

Aucune intégration PVGIS/PVsyst ne sera commencée avant validation de la source, du droit d’utilisation, du format, de la taille et de la stratégie de mise à jour.

---

## 7. Licence commerciale — phase ultérieure séparée

La licence a été retirée de la version actuelle afin de permettre l’utilisation et l’évolution libre de l’application pendant la phase de construction.

Elle pourra être étudiée ultérieurement comme une phase indépendante, avec approbation explicite préalable.

Une future étude devra décider entre :

1. application totalement libre après achat, sans contrôle technique ;
2. licence locale non connectée, avec protection limitée ;
3. activation initiale en ligne puis fonctionnement hors ligne ;
4. licence annuelle ;
5. licence par appareil ;
6. licence par client ou par organisation.

### Principe important

Une application PWA distribuée par lien ne peut pas garantir une protection parfaite contre la copie si tout le code nécessaire est livré au navigateur. Toute future licence devra donc distinguer :

- protection réellement garantie ;
- protection raisonnable ;
- éléments contournables par un utilisateur technique.

Aucune clé réelle, API de licence, base distante ou écran de blocage ne doit être réintroduit sans décision commerciale et technique validée.

---

## 8. Plan de réalisation proposé

## Phase 0 — Cadrage et stabilisation

### Objectifs

- confirmer le périmètre ;
- valider ce qui est déjà livré ;
- figer le moteur de calcul ;
- nettoyer les fonctions non souhaitées ;
- établir les règles de versionnement.

### Livrables

- cahier des charges validé ;
- état initial documenté ;
- liste des fonctions prioritaires ;
- liste des fonctions hors périmètre.

## Phase 1 — Audit technique du socle

### Travaux

- analyser les routes ;
- vérifier les dépendances ;
- vérifier les données locales ;
- vérifier les tailles de bundle ;
- vérifier les erreurs possibles de PDF ;
- vérifier le démarrage sur navigateur et PWA ;
- repérer les appels réseau résiduels ;
- établir une matrice de compatibilité mobile/desktop.

### Critères de sortie

- aucune régression fonctionnelle ;
- tests existants verts ;
- build vert ;
- rapport d’audit disponible.

## Phase 2 — Renforcement de la persistance locale

### Travaux

- vérifier la création, modification, lecture et suppression ;
- vérifier la reprise après fermeture ;
- renforcer les écritures atomiques ;
- gérer les erreurs IndexedDB ;
- versionner le schéma ;
- sécuriser l’import/export ;
- ajouter des tests d’idempotence ;
- prévoir une récupération manuelle.

### Critères de sortie

- aucun projet perdu lors des scénarios testés ;
- import invalide refusé ;
- doublon signalé ou copié sans écrasement ;
- migration locale documentée.

## Phase 3 — Finalisation du devis commercial

### Travaux

- compléter les informations vendeur/client ;
- ajouter numéro de devis et date ;
- ajouter conditions de paiement ;
- améliorer la présentation mobile ;
- ajouter les unités ;
- compléter les règles remise/taxe ;
- permettre la réouverture d’un devis enregistré ;
- synchroniser le devis avec le projet local ;
- améliorer le PDF.

### Critères de sortie

- devis complet créé depuis un projet ;
- calculs contrôlés ;
- modification persistante ;
- PDF lisible sur téléphone et ordinateur.

## Phase 4 — Fiabilisation des rapports PDF

### Travaux

- reproduire les erreurs Android et desktop ;
- vérifier les permissions ;
- améliorer les messages ;
- tester les gros projets ;
- tester les caractères accentués et arabes ;
- tester les pages longues ;
- tester l’ouverture et le partage du fichier ;
- documenter les limites par plateforme.

### Critères de sortie

- rapport technique généré localement ;
- devis PDF généré localement ;
- procédure de dépannage écrite ;
- aucun besoin de stockage cloud.

## Phase 5 — Accessibilité et expérience utilisateur

### Travaux

- améliorer les boutons tactiles ;
- clarifier les messages ;
- ajouter les états de sauvegarde ;
- réduire les étapes inutiles ;
- améliorer les tableaux sur mobile ;
- ajouter des aides contextuelles ;
- tester avec un utilisateur non technique.

### Critères de sortie

- parcours compréhensible sans accompagnement permanent ;
- champs et erreurs identifiables ;
- navigation utilisable sur petit écran.

## Phase 6 — Données solaires et catalogues avancés

### Travaux soumis à approbation

- étude PVGIS ;
- étude des données de rayonnement ;
- import de catalogue CSV/JSON ;
- tarifs locaux ;
- prix fournisseurs ;
- données régionales ;
- gestion des versions de catalogue.

Aucune copie de données protégées ne sera faite sans vérification des droits.

## Phase 7 — Distribution et packaging

### Travaux

- stabiliser la PWA ;
- vérifier l’installation Android ;
- produire les packages desktop ;
- documenter Windows, macOS et Linux ;
- documenter les permissions ;
- préparer les signatures si nécessaire ;
- préparer les pages de téléchargement ;
- tester les mises à jour.

## Phase 8 — Licence commerciale optionnelle

Cette phase ne commencera qu’après approbation explicite.

Elle pourra comprendre :

- comparaison des modèles commerciaux ;
- conception du service ;
- règles de désactivation ;
- appareils autorisés ;
- politique hors ligne ;
- mécanisme cryptographique ;
- administration des licences ;
- tests de contournement réalistes.

---

## 9. Matrice des tests

### 9.1 Tests fonctionnels

| Fonction | Vérification attendue |
|---|---|
| Création de projet | Un projet reçoit un identifiant stable et apparaît dans la liste |
| Modification | Les données et la date de modification sont mises à jour |
| Fermeture/réouverture | Le projet reste disponible sans réseau |
| Suppression | Le projet confirmé est supprimé sans toucher aux autres |
| Appareils | Les totaux de puissance et d’énergie sont corrects |
| Dimensionnement PV | Les résultats correspondent au moteur existant |
| Batterie | La capacité et le nombre d’unités sont cohérents |
| Onduleur | La puissance retenue respecte les contraintes |
| Régulateur | Le courant recommandé est affiché correctement |
| Câblage | Section et protection sont conservées |
| Devis | Les lignes et totaux sont calculés correctement |
| Remise/taxe | Les valeurs s’appliquent dans le bon ordre |
| PDF | Le fichier est généré et lisible |
| Export | Le fichier JSON est créé |
| Import | Les données valides sont restaurées |
| Import invalide | Le fichier est refusé sans écraser les données |
| Hors ligne | Les fonctions locales restent disponibles |
| Langue | Les écrans principaux sont traduits |

### 9.2 Tests de non-régression

À chaque évolution importante :

- `npm test` ;
- `npm run build` ;
- `npm run lint` ;
- contrôle de `src/engine` ;
- contrôle de la génération PDF ;
- contrôle du service worker ;
- contrôle de l’import/export ;
- contrôle du devis ;
- vérification de l’absence d’envoi de projet vers un serveur.

### 9.3 Tests par plateforme

- Chrome Android ;
- navigateur Android compatible PWA ;
- Chrome ou Edge Windows ;
- Safari macOS lorsque disponible ;
- Chrome ou Firefox Linux ;
- application Electron desktop ;
- package Android Capacitor.

---

## 10. Sécurité, confidentialité et limites

### 10.1 Données utilisateur

Les données de projet peuvent contenir :

- nom du client ;
- localisation ;
- habitudes de consommation ;
- informations commerciales ;
- prix et marges.

Ces données doivent rester locales par défaut.

### 10.2 Sauvegarde

Le stockage local n’est pas une sauvegarde invulnérable. L’utilisateur doit être informé que :

- la suppression des données du navigateur peut supprimer les projets ;
- la désinstallation d’une application peut supprimer son stockage ;
- une panne ou une réinitialisation de l’appareil peut provoquer une perte ;
- l’export JSON régulier est recommandé ;
- un fichier exporté doit être conservé dans un emplacement sûr.

### 10.3 Sécurité du code client

Une PWA téléchargée dans un navigateur peut être inspectée et modifiée. Il ne faut donc pas placer dans le frontend :

- secret serveur ;
- clé privée ;
- mot de passe administrateur ;
- identifiants de fournisseur sensibles.

---

## 11. Risques et mesures de réduction

| Risque | Conséquence | Mesure |
|---|---|---|
| Perte du stockage local | Projets indisponibles | Export JSON fréquent et procédure de récupération |
| Échec PDF Android | Document non enregistré | Diagnostic par plateforme et partage alternatif |
| Mise à jour PWA mal gérée | Ancienne version en cache | Message de mise à jour et versionnement |
| Données de catalogue inexactes | Mauvais équipement sélectionné | Validation des fiches et date de mise à jour |
| Formule modifiée par erreur | Résultats techniques incorrects | Tests de non-régression du moteur |
| Écran trop dense sur mobile | Mauvaise expérience chantier | Tests sur petit écran et simplification |
| Copie non autorisée de l’application | Risque commercial | Conditions de vente, distribution maîtrisée et future étude de licence |
| Dépendance à une API externe | Fonction indisponible hors ligne | Fonctionnement local prioritaire |
| Données PVGIS/PVsyst mal licenciées | Risque juridique | Vérification des droits avant intégration |
| Bundle trop lourd | Chargement lent | Découpage et optimisation ultérieurs |

---

## 12. Livrables attendus

### Livrables logiciels

- application Web/PWA ;
- code source TypeScript ;
- moteur de calcul conservé ;
- catalogues embarqués ;
- persistance locale ;
- module devis ;
- rapports PDF ;
- export/import JSON ;
- packages Android et desktop selon les phases ;
- fichiers de configuration de build.

### Livrables documentaires

- cahier des charges ;
- guide utilisateur ;
- guide d’installation PWA ;
- guide d’installation Android ;
- guide d’installation Windows/macOS/Linux ;
- guide de dépannage PDF ;
- format d’export JSON ;
- rapport de tests ;
- notes de version ;
- documentation des catalogues ;
- étude PVGIS/PVsyst si cette phase est validée ;
- étude de licence si cette phase est validée.

---

## 13. Décisions à valider par le propriétaire

Avant les prochaines implémentations, les décisions suivantes doivent être confirmées :

1. Le produit reste-t-il totalement sans compte et sans licence pendant toute la phase de développement ?
2. Le devis doit-il être attaché directement au projet ou conservé comme document séparé ?
3. Quelles informations d’entreprise doivent apparaître sur le devis ?
4. La taxe doit-elle être un pourcentage, un montant fixe, ou les deux ?
5. La remise doit-elle accepter un pourcentage, un montant fixe, ou les deux ?
6. Quel numéro de devis faut-il utiliser : automatique, manuel ou les deux ?
7. Quelles conditions de paiement doivent figurer sur le devis ?
8. Quels pays, devises et règles fiscales doivent être prioritaires ?
9. Quels catalogues et marques doivent être ajoutés en premier ?
10. Faut-il permettre au vendeur de modifier les catalogues depuis l’application ?
11. Quelles plateformes doivent être prioritaires : PWA, Android, Windows, macOS ou Linux ?
12. Quel est le format commercial souhaité : téléchargement direct, PWA installable, APK, packages desktop ou combinaison ?
13. Les données PVGIS sont-elles nécessaires maintenant ou après stabilisation du devis ?
14. Quelles sources de données solaires sont autorisées à être intégrées ?
15. Faut-il prévoir une future licence, ou conserver un accès à vie sans contrôle technique ?
16. Si une licence est étudiée, doit-elle être annuelle, permanente, par appareil ou par client ?
17. Quel niveau de support et de récupération des données sera promis aux clients ?
18. Faut-il fournir un modèle de conditions générales de vente et de limitation de responsabilité ?

---

## 14. Critères de réussite globaux

Le projet sera considéré comme prêt pour une diffusion commerciale lorsque :

- un technicien peut créer un projet sans Internet ;
- il peut saisir ses appareils et consommations ;
- il obtient un dimensionnement cohérent ;
- il peut reprendre son projet après fermeture ;
- il peut exporter une sauvegarde ;
- il peut générer un rapport technique PDF ;
- il peut produire un devis complet ;
- il peut modifier les prix et les lignes ;
- il peut générer un devis PDF ;
- aucune donnée projet n’est envoyée sans action explicite ;
- le fonctionnement mobile et ordinateur est vérifié ;
- les messages d’erreur sont compréhensibles ;
- les tests automatisés sont verts ;
- la procédure d’installation et de sauvegarde est documentée ;
- le propriétaire a validé les décisions commerciales restantes.

---

## 15. Règle de gouvernance du projet

Aucune modification majeure ne doit être appliquée directement au moteur de calcul, aux formules, aux catalogues ou à la stratégie de stockage sans :

1. description du besoin ;
2. analyse d’impact ;
3. validation du propriétaire lorsque le changement est métier ou commercial ;
4. implémentation isolée ;
5. tests ;
6. vérification du build ;
7. mise à jour de la documentation ;
8. validation avant publication ou push GitHub.

Les déploiements GitHub, Vercel, packages mobiles et packages desktop seront traités séparément et uniquement après accord sur le périmètre concerné.
