# Rapport — Packaging installable multi-plateforme

## Cible

Le projet conserve un seul build métier offline et ajoute des enveloppes natives pour produire des fichiers installables : Capacitor pour Android et Electron Builder pour Windows, macOS et Linux. Les enveloppes ne modifient ni le moteur de calcul, ni les formules, ni les données métier.

Un fichier universel ne peut pas installer la même application sur les quatre familles de systèmes. Chaque plateforme impose son format : APK pour Android, installateur EXE/MSI pour Windows, DMG/PKG pour macOS et AppImage/DEB pour Linux.

## État des artefacts

Le build Linux a été produit avec succès dans le sandbox :

- AppImage Linux x86_64 ;
- paquet Debian Linux amd64.

Le projet Android Capacitor a été généré et synchronisé avec le build `dist`. Le build APK doit être exécuté dans un environnement disposant du SDK Android ; le sandbox actuel ne contient pas ce SDK.

Les builds Windows et macOS sont déclarés dans `.github/workflows/build-installers.yml` et s’exécutent sur des runners Windows et macOS dédiés. Le workflow produit un artefact distinct par plateforme.

## Installation et sécurité

Les artefacts de test ne sont pas signés. Android peut demander d’autoriser l’installation depuis une source inconnue. Windows peut afficher SmartScreen pour un EXE non signé. macOS peut bloquer ou avertir via Gatekeeper pour un DMG non signé et non notarisé.

Pour une vente commerciale, il faudra utiliser une clé de signature Android conservée hors du dépôt, un certificat de signature Windows et un compte Apple Developer pour signer et notariser macOS. Ces secrets ne sont pas générés ni ajoutés dans le dépôt.

## Vérification métier

Le build web qui est embarqué dans chaque enveloppe reste celui de l’application autonome offline. Les tests métier continuent d’être exécutés avec `npm test`, et les fichiers de `src/engine` et `src/pdf` restent inchangés.
