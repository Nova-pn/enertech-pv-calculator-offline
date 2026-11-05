# Mission 3 — Rapport PWA et fonctionnement hors ligne

Date : 2026-11-05

## Solution retenue

La PWA utilise `vite-plugin-pwa` 2.0.0, intégré à Vite avec le mode `generateSW` de Workbox. Le service worker est généré lors de `npm run build` et précache les ressources statiques produites par Vite.

Le choix d’un service worker généré évite d’introduire une logique de cache manuelle dans l’application. Le cache ne contient que les fichiers statiques locaux du build. Aucune stratégie runtime n’a été ajoutée pour Supabase, les réponses d’API, les sessions, les jetons ou les données privées.

La mise à jour est configurée en mode `prompt` : une nouvelle version peut être détectée, mais elle n’est appliquée qu’après action sur « Mettre à jour ». Les données IndexedDB sont dans une base indépendante du cache Workbox et ne sont pas supprimées lors du nettoyage des caches obsolètes.

## Fichiers créés ou modifiés

- `vite.config.ts` : configuration VitePWA, manifest, précache, fallback de navigation et nettoyage des caches obsolètes.
- `package.json` et `package-lock.json` : ajout de `vite-plugin-pwa`.
- `src/pwa.ts` : enregistrement du service worker et événements de cycle de vie.
- `src/vite-env.d.ts` : types TypeScript du module virtuel PWA.
- `src/components/PwaStatus.tsx` : état réseau, message de disponibilité hors ligne et mise à jour contrôlée.
- `src/components/Layout.tsx` : intégration de l’indicateur PWA.
- `src/main.tsx` : enregistrement du service worker au démarrage.
- `src/index.css` : suppression de l’import Google Fonts distant ; les polices système de secours sont utilisées hors ligne.
- `src/i18n/index.tsx` : libellés français et anglais pour l’état réseau et les mises à jour.
- `public/icons/icon-192.png` et `public/icons/icon-512.png` : icônes locales du manifest, générées depuis le favicon existant.
- `docs/PWA_OFFLINE_REPORT.md` : présent rapport.

Aucun fichier de `src/engine` n’a été modifié. Les catalogues métier, Supabase Auth, les droits d’accès, IndexedDB et le générateur PDF n’ont pas été modifiés.

## Ressources précachées

Le build a généré :

- `dist/manifest.webmanifest` ;
- `dist/sw.js` ;
- le runtime Workbox ;
- les bundles JavaScript ;
- les feuilles CSS ;
- `index.html` ;
- le favicon et les icônes PWA ;
- les logos JPG locaux ;
- les ressources statiques locales nécessaires au runtime.

Le build a indiqué **16 entrées précachées**, pour environ **1,9 MiB**.

L’import Google Fonts a été retiré. Il ne reste pas de ressource distante indispensable au démarrage de l’interface. Les URLs fournisseurs, WhatsApp, les liens de fiches techniques et Supabase restent des fonctions externes optionnelles ; elles ne sont pas précachées et ne bloquent pas le mode local.

## Fonctionnalités utilisables hors ligne

Après un premier chargement réussi, les éléments suivants ont été validés dans Chromium réel :

- ouverture du shell PWA ;
- navigation vers la page Projets ;
- affichage de l’interface ;
- création d’un projet depuis le formulaire ;
- écriture dans IndexedDB ;
- conservation de l’identifiant et des données locales ;
- récupération du projet après fermeture et réouverture de Chromium ;
- démarrage sans serveur disponible grâce au service worker ;
- accès à la base `enertech-pv-calculator-offline` ;
- affichage explicite du mode hors ligne.

Les catalogues, calculs, traductions, import/export JSON et PDF sont inclus dans le bundle statique ou dans les données locales du dépôt. Leur build et leurs tests existants passent. La génération PDF a déjà été exécutée réellement lors de l’audit de validation de la Mission 2.

## Fonctions nécessitant encore Internet

Les fonctions suivantes restent volontairement dépendantes d’Internet et n’ont pas été contournées :

- connexion Supabase ;
- inscription et confirmation de compte ;
- déconnexion et rafraîchissement de session lorsque Supabase est configuré ;
- analytics Supabase ;
- consultation des sites web fournisseurs ;
- ouverture de WhatsApp, des e-mails et des liens de fiches techniques ;
- toute future vérification distante des abonnements ou des droits.

Aucune donnée Supabase privée n’est mise en cache par le service worker. Les contrôles d’authentification et les droits existants sont conservés.

## Tests exécutés

### Tests automatisés

`npm test` : **PASS**, 4 fichiers et **57 tests réussis**, 0 échec.

`npm run build` : **PASS**. Le manifest et le service worker ont été générés. L’avertissement de taille de chunk supérieur à 500 kB reste non bloquant.

`npm run lint` : **PASS**, 0 erreur et 9 avertissements React non bloquants, dont plusieurs préexistants.

### Tests navigateur Chromium réels

Un profil Chromium vierge a été utilisé avec le build de production servi localement.

1. Chargement en ligne : **PASS**. Le titre `EnerTech PV Calculator` et le manifest sont visibles.
2. Enregistrement du service worker : **PASS**. Un service worker actif contrôle le scope local.
3. Précache : **PASS**. Le cache `workbox-precache-v2-http://127.0.0.1:4173/` a été trouvé.
4. Coupure réseau : **PASS**. `navigator.onLine` est passé à `false`.
5. Rechargement hors ligne : **PASS**. L’interface a été servie par le service worker.
6. Création UI hors ligne : **PASS**. Le projet `Projet Chromium Offline` a été créé depuis la page Projets.
7. Présence IndexedDB : **PASS**. La base `enertech-pv-calculator-offline` a été trouvée et contenait l’enregistrement avec son UUID.
8. Fermeture et réouverture Chromium : **PASS**. Après arrêt du serveur et fermeture de Chromium, le même profil a été rouvert hors ligne. L’application et le projet ont été retrouvés.
9. Intégrité des données locales : **PASS**. Le projet restait visible après la réouverture.

## Test non exécuté

La transition complète entre deux versions distinctes du service worker n’a pas été exécutée sur un serveur de déploiement réel. Un seul build local a été testé et aucun déploiement de production n’a été effectué. Ce point reste à valider avant diffusion commerciale.

La vérification mobile Android réelle n’a pas été exécutée dans cette mission. Chromium desktop headless a été utilisé comme navigateur réel de validation.

## Risques et points restants

Le mode `prompt` évite qu’une mise à jour interrompe silencieusement l’utilisation courante, mais il faudra tester la transition entre deux versions publiées avant production.

Les fonctionnalités nécessitant Supabase affichent ou conservent leur comportement en ligne ; elles ne sont pas artificiellement simulées hors ligne.

Le serveur Vite, Chromium de test et tous les artefacts temporaires de validation ont été arrêtés ou supprimés. Aucun déploiement n’a été effectué.

La Mission 4, consacrée à la synchronisation Supabase, n’a pas commencé.
