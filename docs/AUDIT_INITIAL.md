# Audit initial — EnerTech PV Calculator Offline

Date de l’audit : 2026-11-05

## Périmètre et règle de protection

Le dépôt source audité est `https://github.com/Nova-pn/enertech-pv-calculator.git`, branche `main`, commit de référence `456abc0`.

Le nouveau dépôt est `https://github.com/Nova-pn/enertech-pv-calculator-offline.git`. Il est privé et indépendant. La copie initiale a été créée sans modifier le dépôt source, sans conserver son répertoire `.git`, puis poussée sur une nouvelle branche `main`.

Vérification effectuée : les 69 fichiers suivis de la copie ont les mêmes chemins et le même contenu que le dépôt source au moment du clonage. Le dépôt original est resté propre (`main...origin/main`, aucune modification locale).

## État technique observé

- Application React 19 + TypeScript 6 + Vite 8.
- Routage côté client avec `HashRouter`.
- Style Tailwind/PostCSS.
- Génération PDF locale avec `jsPDF` et `jspdf-autotable`.
- Moteur de calcul pur dans `src/engine/calculations.ts`, avec tests Vitest.
- Catalogues intégrés dans le bundle sous `src/data/` : panneaux, batteries, onduleurs, régulateurs, câbles et protections.
- Annuaire fournisseurs intégré dans `src/data/suppliers.ts`.
- Logos et favicon présents localement.
- Cinq langues déclarées dans l’interface : français, anglais, espagnol, arabe et kiswahili.
- Les calculs, la consultation des catalogues et le PDF sont déjà principalement exécutés côté navigateur.

## Fonctionnalités repérées

Les routes et composants couvrent notamment l’accueil, le projet, la consommation, le champ PV, la batterie, l’onduleur, le régulateur MPPT/PWM, le câblage et la protection, les résultats, les projets sauvegardés, les fournisseurs, les statistiques, l’authentification et la personnalisation du rapport.

Le moteur comprend le bilan énergétique, la puissance PV, les configurations série/parallèle, le dimensionnement batterie/onduleur/régulateur, les contrôles de compatibilité, la chute de tension et les recommandations de câbles/protections.

## Dépendances opérationnelles à Internet identifiées

### Supabase et authentification

- `src/lib/supabase.ts` instancie `@supabase/supabase-js` à partir de `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
- `src/context/AuthContext.tsx` utilise Supabase Auth : session persistante, inscription, connexion, confirmation d’e-mail, rafraîchissement et déconnexion.
- L’URL de redirection d’inscription pointe vers `https://enertech-pv-calculator.vercel.app/`.
- `src/lib/projectStorage.ts` tente de lire, créer, mettre à jour et supprimer les projets dans la table Supabase `projects` lorsque l’utilisateur est connecté.
- `src/lib/analytics.ts` envoie des événements dans `activity_events` lorsque Supabase est configuré.
- Les schémas SQL Supabase présents concernent `projects`, `activity_events` et un schéma préparatoire `suppliers`.

### Ressources distantes non indispensables au calcul

- `src/index.css` importe les polices Google Fonts ; elles devront être embarquées localement ou remplacées par une pile locale.
- Les catalogues et fournisseurs contiennent des URLs de sources, de fiches techniques, de sites web et de liens WhatsApp. Ces liens doivent rester informatifs et facultatifs hors connexion.
- Les liens externes ne doivent pas bloquer l’affichage, la recherche dans les catalogues, les calculs, les projets ou les rapports.

### Stockage actuel

- Les projets utilisent `localStorage` en solution de repli, avec une limite actuelle de 50 projets et une clé dépendante de l’utilisateur (`anonymous` ou identifiant Supabase).
- La langue, la personnalisation de marque et les modifications du rapport utilisent aussi `localStorage`.
- Le contexte principal `ProjectContext` conserve l’état courant uniquement en mémoire jusqu’à une sauvegarde explicite.
- Il n’existe pas encore de migration versionnée de base locale ni de format d’export/import de projet identifié dans l’audit initial.

## Risques et points à traiter dans la version hors ligne

1. Retirer la dépendance fonctionnelle à Supabase Auth, Database et Analytics sans supprimer de fonctionnalité métier utile.
2. Définir une identité locale ou un mode sans compte, puisque l’application ne doit exiger ni authentification ni serveur.
3. Remplacer la persistance JSON `localStorage` par une base locale robuste et versionnée, probablement IndexedDB/Dexie pour la PWA et Capacitor, ou SQLite si les contraintes Android/Desktop le justifient.
4. Préserver plusieurs projets, leurs mises à jour et suppressions, les données après fermeture/redémarrage, et assurer les migrations sans perte.
5. Ajouter export/import d’un projet et export/import de l’ensemble des projets avec validation d’intégrité et gestion d’erreurs.
6. Embarquer les polices et toutes les ressources nécessaires au PDF et au démarrage hors connexion.
7. Ajouter une stratégie PWA offline et étudier Capacitor pour générer l’APK Android ; évaluer Tauri/Electron uniquement après validation de la cible desktop.
8. Vérifier la couverture réelle des traductions, notamment les clés qui retombent sur l’anglais ou le français.
9. Conserver les liens fournisseurs/WhatsApp/site web comme actions optionnelles lorsque la connectivité existe.
10. Mettre en place des tests de non-régression et un test réel avec réseau désactivé.

## Plan proposé, sans modification appliquée à ce stade

1. Cartographier les flux d’authentification, projets, analytics et ressources distantes.
2. Écrire les contrats de stockage local et de migration avant de modifier les composants.
3. Introduire une couche de persistance locale abstraite, testée, sans réécrire le moteur de calcul.
4. Désactiver/remplacer progressivement Supabase dans la copie uniquement.
5. Ajouter sauvegarde/restauration et vérifications d’intégrité.
6. Ajouter le cache PWA et les ressources locales.
7. Intégrer Capacitor et produire un APK de test.
8. Exécuter les tests métier, les tests de persistance, les tests multilingues, puis les essais avec Internet désactivé.

## État des validations au démarrage

- Copie indépendante GitHub : validée.
- Dépôt original intact : validé.
- Égalité des fichiers de la copie initiale : validée.
- Build/tests de l’original : non exécutés pendant cet audit initial, car les dépendances npm n’étaient pas installées dans le workspace d’audit.
- Fonctionnement réellement hors ligne : non validé à ce stade.
- APK Android et version desktop/PWA : non produits à ce stade.

Ce document est un état des lieux. Il ne constitue pas encore une implémentation offline et ne modifie pas le code métier copié.
