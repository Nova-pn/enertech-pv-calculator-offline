# Mises à jour Windows

L’application Windows vérifie la version distante après son démarrage, uniquement lorsque le réseau est disponible. Cette vérification ne bloque jamais l’utilisation hors ligne et échoue silencieusement si l’URL est inaccessible.

## URL permanente des métadonnées

```text
https://enertech-pv-calculator-offline.vercel.app/updates/latest.json
```

Le fichier contient la version publiée, les notes de version, l’URL de téléchargement Windows, la taille et l’empreinte SHA-256 de l’installeur.

Pour publier une nouvelle version :

1. Construire un nouvel installeur Windows.
2. Publier l’EXE sur un hébergement HTTPS public et durable.
3. Mettre à jour `public/updates/latest.json` avec le nouveau numéro de version, l’URL, la taille et le SHA-256.
4. Pousser les changements sur `main` afin que Vercel redéploie le fichier.

L’application compare la version distante avec sa version locale. Si la version distante est supérieure, elle propose le téléchargement à l’utilisateur. L’installation reste volontaire et les données locales ne sont pas supprimées.

> L’URL Vercel des métadonnées est permanente. L’URL du fichier EXE doit également être permanente : un lien CDN temporaire ne doit pas être utilisé pour une publication définitive.
