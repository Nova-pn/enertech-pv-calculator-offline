# Mission 2 — Rapport de persistance locale robuste

Date : 2026-11-05

## Résultat

La persistance des projets utilise désormais IndexedDB via Dexie, avec une base nommée `enertech-pv-calculator-offline` et une version de schéma initiale `v1`.

La migration est locale, idempotente et non destructive. Les anciennes clés `localStorage` ne sont pas supprimées. Supabase Auth reste présent et inchangé ; aucune synchronisation cloud n’a été ajoutée dans cette mission.

## Fichiers modifiés

- `package.json` : ajout de `dexie`, `fake-indexeddb` pour les tests et du script `npm test`.
- `package-lock.json` : verrouillage des nouvelles dépendances.
- `src/lib/projectStorage.ts` : nouvelle couche IndexedDB, schéma, migration, CRUD, états de synchronisation, export/import et téléchargement de sauvegarde.
- `src/components/Projects.tsx` : utilisation de la persistance locale et ajout des boutons d’export/import JSON.
- `src/i18n/index.tsx` : libellés français/anglais des actions de sauvegarde et restauration.
- `src/lib/projectStorage.test.ts` : tests de persistance, migration, durabilité et récupération.

Le moteur de calcul `src/engine/` n’a pas été modifié. Les formules et les tests métier existants sont inchangés.

## Modèle local

Chaque enregistrement projet contient :

- `id` : identifiant UUID stable, conservé lors des modifications et des exports/imports ;
- `ownerScope` : espace local (`anonymous` par défaut ou identifiant utilisateur) ;
- `name` ;
- `state` : état complet `ProjectState`, comprenant informations projet, appareils, consommations, paramètres PV, batterie, onduleur, régulateur, câblage, protections et équipements sélectionnés ;
- `createdAt` ;
- `updatedAt` ;
- `syncStatus` : `local_only`, `pending`, `synced` ou `sync_error` ;
- `syncError` facultatif.

Les résultats sont dérivés de `ProjectState` par le moteur existant et sont donc récupérés de manière déterministe à la réouverture, sans duplication ni modification des formules.

Les index IndexedDB sont `id`, `ownerScope`, `updatedAt` et `syncStatus`. Les opérations d’écriture utilisent une transaction Dexie atomique afin de réduire le risque de projet partiellement écrit lors d’une fermeture inattendue.

## Migration `localStorage`

Au premier accès à la base :

1. Toutes les clés commençant par `enertech-saved-projects:` sont parcourues.
2. Le suffixe de la clé conserve l’ancien espace utilisateur (`anonymous` ou identifiant Supabase).
3. Les projets valides sont convertis vers le schéma IndexedDB.
4. Les anciens projets conservent leur identifiant et leur état complet.
5. Les anciens projets sans `createdAt` reçoivent leur ancienne date `updatedAt` comme date de création.
6. Les projets sans statut reçoivent `local_only`.
7. Une marque de migration est écrite dans la table `meta` pour rendre l’opération idempotente.
8. Les clés `localStorage` originales restent intactes et récupérables.

Les entrées invalides sont ignorées sans interrompre les autres migrations. La base ne remplace pas un enregistrement déjà présent avec le même identifiant.

## Sauvegarde et récupération

`createProjectsBackup()` produit un fichier JSON versionné avec :

- format `enertech-project-backup` ;
- version de schéma `1` ;
- date d’export ;
- liste des projets.

L’interface de la page Projets permet d’exporter les projets de l’espace courant et d’importer un fichier JSON. La restauration :

- vérifie le format avant écriture ;
- conserve les identifiants stables ;
- réaffecte les projets à l’espace local courant ;
- conserve le projet local le plus récent en cas de conflit ;
- ne supprime aucun projet existant ;
- signale le nombre de projets importés et ignorés.

## Tests exécutés

Commande : `npm test`

Résultat final : **57 tests réussis dans 4 fichiers**.

Couverture pertinente :

- création d’un projet ;
- modification avec conservation de l’identifiant et de la date de création ;
- sauvegarde et lecture ;
- fermeture puis réouverture de la base ;
- récupération après suppression via export/import ;
- suppression ;
- migration d’une ancienne clé `localStorage` ;
- conservation de l’ancienne clé après migration ;
- rejet d’un fichier de sauvegarde invalide ;
- non-régression des tests catalogue, fournisseurs et moteur de calcul.

Commande : `npm run build`

Résultat : **build réussi** avec TypeScript et Vite. Vite signale uniquement un avertissement existant/structurel sur la taille d’un chunk minifié supérieur à 500 kB ; ce n’est pas une erreur de compilation.

Commande : `npm run lint`

Résultat : **0 erreur**, 9 avertissements déjà présents ou génériques, notamment Fast Refresh et quelques règles React hooks. Aucun avertissement bloquant n’a été introduit par la couche IndexedDB.

## Limites connues de cette mission

- Le champ de statut est préparé pour une future synchronisation, mais aucune synchronisation cloud n’est lancée.
- Supabase Auth et les droits d’accès n’ont pas été supprimés ni refondus.
- Les projets cloud existants ne sont pas importés automatiquement dans la base locale dans cette mission, afin de ne pas démarrer une synchronisation cloud sans validation.
- La persistance automatique à chaque frappe n’a pas été ajoutée : la sauvegarde explicite reste l’action qui garantit l’enregistrement du projet. L’écriture elle-même est transactionnelle et durable dans IndexedDB.
- Aucun déploiement de production, APK Android ou test réseau désactivé n’a été effectué.
- `npm install` signale 3 vulnérabilités dans l’arbre npm existant (2 modérées, 1 élevée). Elles n’ont pas été corrigées automatiquement afin de ne pas modifier des dépendances hors périmètre.

## État Git

Les changements sont préparés uniquement dans `Nova-pn/enertech-pv-calculator-offline`. Le dépôt original n’est pas modifié. Aucun déploiement n’a été effectué.
