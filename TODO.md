# TODO — Application autonome offline

## Retirer les dépendances distantes

- [x] L'application ne monte plus `AuthProvider` et ne propose plus de route ou d'écran de compte.
- [x] Les analytics distantes et le tableau de statistiques Supabase sont retirés du parcours applicatif.
- [x] Le package Supabase, les variables d'environnement Supabase et les imports associés sont retirés.
- [x] Aucun projet, résultat, événement ou donnée utilisateur n'est envoyé à un serveur.

## Préserver le fonctionnement local

- [x] Le moteur de calcul et ses formules restent inchangés.
- [x] La base d'équipements embarquée reste inchangée.
- [x] Les projets sont créés, modifiés, ouverts et supprimés dans IndexedDB/Dexie.
- [x] L'export et l'import JSON restent disponibles pour les sauvegardes manuelles.
- [x] La génération PDF reste locale.
- [x] La PWA et le Service Worker conservent les ressources nécessaires au fonctionnement hors ligne.

## Valider la livraison

- [x] `npm test` réussit : 57 tests, 0 échec.
- [x] `npm run build` réussit sans variables Supabase.
- [x] `npm run lint` réussit avec 0 erreur et 6 avertissements non bloquants.
- [x] Un audit des références réseau confirme qu'aucun appel Supabase ou analytics distant ne subsiste.
- [x] Le diff confirme que `src/engine` et `src/pdf` n'ont pas été modifiés.

## Module devis local — tranche 1

- [x] Afficher une section de devis depuis l’écran Résultats.
- [x] Préremplir les lignes avec les panneaux, batteries, onduleur, régulateur, câbles et protections sélectionnés.
- [x] Permettre de modifier la désignation, la quantité et le prix unitaire de chaque ligne.
- [x] Permettre d’ajouter et de supprimer des lignes manuelles.
- [x] Calculer le sous-total, la main-d’œuvre, le transport, la remise, la taxe et le total général en FCFA/XOF.
- [x] Sauvegarder le brouillon du devis localement, sans envoi cloud.
- [x] Générer un PDF de devis local.
- [x] Tester les calculs de lignes, totaux et remise/taxe : 3 tests réussis.
