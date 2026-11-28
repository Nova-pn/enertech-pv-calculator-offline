# Rapport d’implémentation — licence individuelle, tranche 1

## Périmètre réalisé

Cette tranche ajoute un verrouillage obligatoire de l’interface avant l’accès aux routes métier. La licence est traitée séparément des projets IndexedDB/Dexie : aucun projet, résultat ou rapport n’est envoyé à un serveur.

Les éléments ajoutés sont :

- `src/context/LicenseContext.tsx` : état `loading`, `absent`, `active` ou `error`, activation et verrouillage global.
- `src/license/licenseStorage.ts` : stockage local de l’activation et identifiant d’installation, avec une clé différente de celle des projets.
- `src/license/licenseService.ts` : contrat d’adaptateur pour le futur service distant et mode démonstration explicitement limité au développement.
- `src/components/LicenseGate.tsx` : écran obligatoire de saisie de licence.
- `src/license/licenseService.test.ts` : tests de licence valide, invalide et expirée.
- `src/App.tsx`, `src/main.tsx`, `src/components/Layout.tsx` : branchement du provider et blocage du contenu métier.
- `.env.example` : documentation de `VITE_LICENSE_DEMO` et du futur `VITE_LICENSE_API_URL`.

## Sécurité et limites assumées

Le frontend ne génère pas de licence commerciale et ne contient aucun secret serveur. Sans API distante configurée, l’application refuse l’activation réelle. `DEMO-ENERTECH` n’est accepté que si `VITE_LICENSE_DEMO=true` et que le build est en mode développement ; il ne doit jamais être utilisé pour vendre l’application.

La signature serveur, la limite de deux appareils, la révocation, le remplacement d’appareil et la durée hors ligne ne sont pas prétendus implémentés. La durée hors ligne reste une décision commerciale ouverte ; les 90 jours ne sont pas codés.

## Vérifications exécutées

| Vérification | Résultat | Preuve |
|---|---:|---|
| Tests Vitest ciblés et persistance existante | PASS | 2 fichiers, 8 tests réussis, 0 échec |
| Lint | PASS | `npm run lint` : 0 avertissement, 0 erreur |
| Build TypeScript/Vite | FAIL — blocage du dossier | `npm run build` atteint TypeScript mais échoue sur 55 erreurs de modules absents dans le dossier transmis (`Home`, étapes, `types`, `engine/calculations`, catalogues, branding, assets, packages historiques, etc.) |
| Moteur et PDF | PASS pour le périmètre de cette tranche | Aucun fichier de `src/engine` ou `src/pdf` n’a été modifié par la licence |
| Déploiement | NON EFFECTUÉ | Aucun serveur ni API de production créé ou déployé |
| PVGIS/PVsyst | NON TRAITÉ | Explicitement conservé pour une phase ultérieure |

Le dossier initial ne contenait pas non plus `tsconfig.json` ni les dépendances installées. Les trois fichiers `tsconfig*.json` minimaux ont été ajoutés pour permettre au compilateur d’atteindre les vrais diagnostics, et les dépendances ont été installées avec `npm install --legacy-peer-deps`. Le build ne peut être déclaré PASS tant que les fichiers applicatifs manquants ne sont pas restaurés.

## Suite nécessaire avant commercialisation

1. Restaurer ou rattacher le dépôt complet afin que le build global redevienne valide.
2. Valider l’hébergement et le schéma de l’API de licences.
3. Implémenter l’activation distante, la clé publique intégrée et la vérification du jeton signé.
4. Valider commercialement la politique hors ligne et la règle des deux appareils.
5. Tester les cas réels : licence annuelle, seconde activation, remplacement, révocation, renouvellement et expiration.
6. Ne pas publier une version commerciale avec le mode démonstration activé.
