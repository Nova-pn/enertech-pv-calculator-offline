# Plan — EnerTech PV Calculator autonome offline

## Objectif

Transformer la copie offline en application distribuable une fois, sans compte, sans authentification, sans Supabase, sans serveur de licences, sans synchronisation et sans stockage distant des projets. Après installation, l'application utilise uniquement les ressources embarquées, le Service Worker, IndexedDB/Dexie et le stockage local de l'appareil.

## Décisions produit

- Accès à vie après achat/distribution de l'application.
- Aucun compte utilisateur et aucune connexion exigée pour utiliser l'application.
- Les projets restent uniquement sur le téléphone ou l'ordinateur de l'utilisateur.
- Export/import JSON manuel conservé comme sauvegarde contrôlée par l'utilisateur.
- Le moteur de calcul, les formules, les catalogues techniques et les rapports PDF restent inchangés.
- La PWA doit continuer à fonctionner après installation et mise en cache, sans réseau.

## Architecture cible

- `src/main.tsx` : démarrage React sans `AuthProvider`.
- `src/App.tsx` : routes métier, projets et informations ; suppression des routes Auth et analytics distantes.
- `src/components/Layout.tsx` : navigation sans compte et sans télémétrie réseau.
- `src/components/Projects.tsx` et `src/lib/projectStorage.ts` : projets locaux IndexedDB/Dexie, export/import et suppression.
- `src/lib/analytics.ts` : suivi local désactivé ou supprimé ; aucun `fetch` ni appel Supabase.
- `src/lib/supabase.ts`, `src/context/AuthContext.tsx` et `src/components/Auth.tsx` : retirés du chemin applicatif.
- `vite.config.ts`, `src/pwa.ts` et les assets PWA : conservés pour le démarrage offline.

## Module devis — première tranche

- Le devis est un module local séparé du moteur de dimensionnement.
- Les équipements sélectionnés et les quantités calculées alimentent automatiquement les lignes initiales du devis.
- Les prix unitaires, quantités, main-d’œuvre, transport, remise et taxe restent modifiables par l’utilisateur.
- La devise initiale est le FCFA/XOF, avec sauvegarde locale et export PDF local.
- Les devis restent locaux et ne nécessitent aucun compte.
- Les tarifs catalogue permanents, le multi-devises avancé et le document combiné rapport + devis restent des évolutions ultérieures.

## Design

Style existant conservé : outil technique sobre, palette forest/sun, hiérarchie éditoriale compacte et interface orientée chantier. Le changement est fonctionnel, pas une refonte graphique. Les libellés doivent expliquer clairement « stockage local », « export manuel » et « aucune connexion requise ».

## Vérifications

- absence de références runtime à Supabase/Auth ou d'appels réseau métier ;
- build TypeScript/Vite ;
- tests existants ;
- tests de persistance locale et export/import ;
- contrôle que `src/engine` et les PDF n'ont pas été modifiés ;
- contrôle du service worker et des artefacts PWA ;
- test de démarrage sans variables Supabase.
