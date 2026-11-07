# Rapport — EnerTech PV Calculator autonome offline

## Décision appliquée

La cible commerciale retenue est une application distribuée une fois, utilisable à vie après installation, sans compte utilisateur, sans authentification, sans licence en ligne, sans Supabase, sans serveur de licences et sans synchronisation cloud. Le seul stockage des projets est celui de l’appareil de l’utilisateur : IndexedDB via Dexie, avec export et import JSON manuels.

L’application doit toutefois être téléchargée ou installée une première fois depuis un support de distribution. Après installation et mise en cache de la PWA, ses fonctions métier ne nécessitent plus de réseau. Une suppression des données du navigateur ou du profil peut toujours supprimer les données locales ; l’export JSON reste donc la sauvegarde de récupération.

## Modifications réalisées

Le démarrage React ne monte plus `AuthProvider`. Les routes et composants de compte ont été retirés, ainsi que le tableau d’analytics distant. Le menu principal ne propose plus de compte, de connexion, de déconnexion ou de statistiques serveur.

La dépendance `@supabase/supabase-js`, le client Supabase, le contexte Auth, l’écran Auth et le tableau Analytics ont été retirés. Le fichier `.env.example` n’expose plus de variables Supabase. La fonction `trackEvent` est conservée comme no-op locale afin que les écrans métier restent compatibles sans transmettre d’événement.

La couche de projets conserve IndexedDB/Dexie, les identifiants stables, les dates, les résultats, les statuts locaux et l’export/import. Les anciennes clés localStorage sont encore lues sans être supprimées, mais toutes les données migrées sont maintenant placées dans l’espace local unique de l’appareil, sans filtrage par compte.

Le moteur de calcul, les formules, les catalogues et la génération PDF n’ont pas été modifiés. Aucun fichier de `src/engine` ni de `src/pdf` n’apparaît dans le diff.

## Fonctionnement final

Un client reçoit l’application et l’installe sur son ordinateur ou son téléphone. Il n’a pas à créer de compte et aucune activation réseau n’est nécessaire. Il peut créer un projet, saisir les appareils et consommations, configurer le photovoltaïque et les batteries, consulter les résultats, enregistrer le projet, fermer l’application et le retrouver plus tard sur le même appareil ou le même profil navigateur.

Les données ne sont pas déposées dans une base distante. Les projets restent dans l’espace de stockage local de l’origine de l’application. L’export JSON permet de déplacer manuellement les projets vers un autre appareil et l’import vérifie le format, conserve les identifiants et évite les remplacements plus anciens.

## Vérifications exécutées

| Fonctionnalité | Méthode | Résultat | Preuve |
|---|---|---:|---|
| Tests de calcul | `npm test` | PASS | 4 fichiers, 57 tests réussis, 0 échec |
| Persistance locale | Tests Vitest IndexedDB/Dexie | PASS | création, modification, suppression, réouverture, migration et import/export couverts |
| Build | `npm run build` | PASS | TypeScript et Vite terminés sans erreur |
| PWA | Vérification `dist/sw.js` et `dist/manifest.webmanifest` | PASS | Service Worker et manifest générés ; 16 entrées précachées |
| Lint | `npm run lint` | PASS avec avertissements | 0 erreur, 6 avertissements non bloquants |
| Absence de Supabase/Auth runtime | grep sources et bundle final | PASS | aucune référence Supabase/Auth ou appel réseau applicatif trouvé |
| Moteur de calcul | `git diff --quiet -- src/engine` | PASS | aucun fichier moteur modifié |
| PDF | `git diff --quiet -- src/pdf` | PASS | aucun fichier PDF modifié |

Le lint signale six avertissements existants ou non bloquants concernant Fast Refresh, une dépendance de hook et l’actualisation asynchrone de l’écran Projets. Ils ne bloquent ni la compilation ni l’exécution des tests et ne concernent pas le retrait de Supabase.

## Fichiers principaux modifiés

- `.env.example`
- `package.json` et `package-lock.json`
- `src/main.tsx`
- `src/App.tsx`
- `src/components/Layout.tsx`
- `src/components/Projects.tsx`
- `src/components/Results.tsx`
- `src/i18n/extras.ts`
- `src/lib/analytics.ts`
- `src/lib/projectStorage.ts`
- `plan.md` et `TODO.md`

Fichiers supprimés du parcours applicatif : `src/context/AuthContext.tsx`, `src/components/Auth.tsx`, `src/components/AnalyticsDashboard.tsx` et `src/lib/supabase.ts`.

## Limites assumées

Une application distribuée sans mécanisme de licence ne peut pas empêcher techniquement la copie de l’installateur. L’accès à vie signifie ici que le produit ne vérifie pas de droit en ligne et ne bloque pas l’utilisation après achat ; la protection commerciale repose sur la distribution et les conditions de vente, pas sur un contrôle cryptographique embarqué.

IndexedDB est local à l’appareil et au profil navigateur. La suppression des données du navigateur, le mode privé, un changement de profil ou une éviction liée au stockage peuvent rendre les projets indisponibles. Cette limite ne constitue pas une perte distante : aucun serveur ne possède une copie des projets. Les sauvegardes JSON doivent être recommandées aux utilisateurs.

La liste des fournisseurs peut contenir des liens ou coordonnées destinés à l’utilisateur. Ces liens sont des actions externes optionnelles et ne sont pas nécessaires au moteur de calcul, à la persistance locale ou à la génération PDF.
