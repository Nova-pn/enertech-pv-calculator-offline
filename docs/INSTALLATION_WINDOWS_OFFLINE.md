# Installer EnerTech PV Calculator sur un PC Windows sans Internet

## Fichier à utiliser

Utiliser le fichier :

```text
EnerTech PV Calculator-1.0.0-windows-installer-x64.exe
```

Ce fichier est un **installateur NSIS**, et non un fichier portable ni une archive extraite dans un dossier temporaire. Il installe l’application dans un emplacement permanent du profil Windows de l’utilisateur, crée un raccourci stable sur le Bureau et une entrée dans le menu Démarrer.

## Installation chez le client

1. Télécharger l’artefact `windows-installer` depuis GitHub Actions sur un ordinateur connecté.
2. Copier le fichier `.exe` sur une clé USB.
3. Sur le PC du client, copier le `.exe` dans un dossier permanent, par exemple `Téléchargements` ou `Bureau`.
4. Double-cliquer sur l’installateur.
5. Conserver le dossier d’installation proposé et terminer l’installation.
6. Lancer **EnerTech PV Calculator** depuis le raccourci créé sur le Bureau ou depuis le menu Démarrer.

Une fois installée, l’application ne nécessite pas Internet : les catalogues, calculs, interface, sauvegardes locales et génération des rapports PDF sont embarqués dans l’application.

## Pourquoi le raccourci reste valide

Le raccourci créé par l’installateur pointe vers l’exécutable installé par Windows. Il ne pointe pas vers :

- un fichier `.bin` temporaire ;
- un dossier d’extraction de ZIP ;
- le dépôt GitHub ;
- le dossier `dist` de développement ;
- le dossier `Temp` de Windows.

Le build utilise également `app.getAppPath()` pour charger l’interface depuis l’application installée, y compris lorsque les fichiers sont regroupés dans `app.asar`.

## Mise à jour

Pour distribuer une nouvelle version :

1. Construire une nouvelle version avec un numéro supérieur, par exemple `1.0.1`.
2. Désinstaller éventuellement l’ancienne version depuis **Applications et fonctionnalités** si l’installateur ne propose pas directement la mise à jour.
3. Lancer le nouvel installateur.
4. Vérifier que les projets sauvegardés sont toujours présents avant toute désinstallation. Les sauvegardes IndexedDB sont stockées dans le profil utilisateur Electron et ne sont pas dans le dossier temporaire de l’installateur.

## Attention à SmartScreen

L’installateur n’est pas signé numériquement. Windows peut afficher un avertissement SmartScreen lors du premier lancement. Dans ce cas, vérifier que le fichier provient bien de la clé USB préparée depuis le dépôt officiel, puis choisir **Informations complémentaires** > **Exécuter quand même**.

Pour une distribution commerciale régulière, il est recommandé de signer l’installateur avec un certificat de signature de code Windows.

## Génération de l’installateur

Le projet est configuré pour produire l’installateur Windows sur un runner Windows :

```bash
npm ci
npm run desktop:windows
```

Le résultat est placé dans `release/`. Le workflow GitHub Actions `Build installable packages` produit l’artefact `windows-installer` lorsqu’il est lancé manuellement ou lorsqu’un tag `v*` est poussé.

Le mode `portable` existe seulement pour des essais techniques. Il ne doit pas être utilisé pour l’installation du client, car son exécutable peut être déplacé ou exécuté depuis un dossier temporaire.
