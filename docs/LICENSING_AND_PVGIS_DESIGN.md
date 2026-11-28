# Conception proposée — Licences individuelles et données photovoltaïques

## 1. Décision fonctionnelle

Chaque utilisateur doit saisir une licence avant d’accéder aux fonctions métier. Une licence est créée par le vendeur lors de la vente, remise à un seul client, puis activée sur un seul appareil. Une personne qui possède uniquement le lien Vercel ne doit pas pouvoir ouvrir l’application métier.

Il ne faut pas générer automatiquement une licence à chaque visite anonyme. Sinon, n’importe qui pourrait obtenir une licence gratuitement. Le flux correct est : vente confirmée → génération d’une licence unique côté vendeur → remise de la clé → première activation par le client.

Les projets, informations clients, équipements sélectionnés, résultats et PDF restent locaux dans IndexedDB ou dans le stockage de l’appareil. Le serveur de licences ne reçoit pas les projets.

## 2. Architecture à coût nul au démarrage

La proposition la plus cohérente est :

- Vercel conserve le frontend public, uniquement si ses conditions commerciales sont respectées ;
- Cloudflare Worker héberge l’API de licences ;
- Cloudflare D1 conserve les licences et activations ;
- Cloudflare Turnstile protège l’écran d’activation contre les robots ;
- IndexedDB conserve les projets et le jeton d’activation localement.

Cloudflare documente un quota Workers Free de 100 000 requêtes par jour et l’absence de facturation de la durée CPU dans le quota gratuit indiqué. D1 Free permet jusqu’à 10 bases et une base de 500 Mo, avec des limites de requêtes par invocation. Turnstile propose un plan gratuit avec des challenges illimités, jusqu’à 20 widgets et 10 noms d’hôte par widget. Ces quotas sont largement suffisants pour un petit lancement, mais ils peuvent changer et ne constituent pas une garantie de gratuité permanente.

Vercel Hobby est un point de vigilance important : ses conditions indiquent que ce plan est réservé à l’usage personnel ou non commercial. Pour une application vendue, il ne faut donc pas considérer Vercel Hobby comme une base juridique fiable pour une activité commerciale. Il faut vérifier le plan et les conditions du compte avant la vente.

## 3. Flux de licence individuelle

1. Le vendeur ouvre un écran d’administration privé.
2. Il crée une licence pour une vente confirmée.
3. Le serveur génère une valeur aléatoire longue, jamais prévisible.
4. La base enregistre seulement l’empreinte de la clé, et non la clé en clair.
5. Le vendeur remet la clé au client.
6. Le client ouvre le lien Vercel.
7. L’application affiche l’écran de licence et bloque les routes métier.
8. Le client saisit sa clé et relève éventuellement un nom d’appareil.
9. Le navigateur génère une paire de clés Web Crypto.
10. L’application envoie la clé publique, l’empreinte de la licence et le jeton Turnstile à l’API.
11. L’API vérifie la licence et refuse toute activation si elle possède déjà une autre activation active.
12. L’API renvoie un jeton signé contenant la licence, l’identifiant d’installation, les droits et la politique hors ligne.
13. L’application vérifie localement la signature avec la clé publique embarquée.
14. Les fonctions métier deviennent accessibles.
15. Les projets sont enregistrés uniquement sur l’appareil.

Endpoints proposés :

- `POST /admin/licenses` : création d’une licence, uniquement avec un secret administrateur jamais inclus dans le frontend ;
- `POST /admin/licenses/revoke` : révocation manuelle ;
- `POST /admin/licenses/reset-device` : remplacement d’un appareil après contrôle du vendeur ;
- `POST /v1/activate` : activation initiale avec licence, clé publique d’installation et Turnstile ;
- `POST /v1/refresh` : nouvelle attestation lorsque la politique le prévoit ;
- `GET /v1/status` : vérification minimale d’un jeton, sans données de projet.

Aucun endpoint public ne doit générer une licence. L’écran d’administration doit être séparé de l’application client et protégé par un secret ou une authentification administrative.

## 4. Politique hors ligne recommandée

Pour limiter le coût et respecter le besoin hors ligne : activation en ligne obligatoire une seule fois, puis période hors ligne de 90 jours. Une validation légère est demandée ensuite pour renouveler l’attestation. Une panne temporaire du service ne doit pas bloquer immédiatement un client déjà activé : une période de grâce locale doit être prévue.

Une licence réellement permanente, activée une seule fois et utilisable éternellement sans Internet, ne permet pas de révoquer efficacement une copie déjà activée. Il faut choisir entre confort hors ligne maximal et capacité de contrôle. Pour une application commerciale, 90 jours hors ligne avec période de grâce est le compromis recommandé.

## 5. Limite « une licence, un appareil »

La règle côté serveur sera stricte : une licence possède au maximum une activation active. La clé publique de l’installation sert d’identité technique. Toutefois, dans une PWA, cette identité n’est pas inviolable : effacer les données du navigateur, changer de navigateur, utiliser le mode privé ou restaurer un profil peut créer une nouvelle identité. Un utilisateur techniquement avancé peut aussi modifier le JavaScript local.

La protection PWA est donc raisonnable, mais pas absolue. Les packages natifs Android, Windows et macOS permettent une meilleure conservation de l’identité, mais même une application distribuée au client ne peut pas être protégée contre tout contournement. Les remplacements d’appareil doivent être effectués par le vendeur, avec un nombre de remplacements documenté.

## 6. Protection contre le partage du lien

Le lien Vercel peut rester public, mais il ne doit livrer qu’un écran de licence avant activation. Les routes métier, données embarquées et actions de calcul doivent être masquées derrière un état d’activation vérifié. Cette protection doit être accompagnée d’une validation serveur : une simple variable localStorage ou IndexedDB ne suffit pas.

Il faut aussi éviter de mettre une clé secrète dans le JavaScript Vercel. La clé privée de signature reste uniquement côté Worker ou dans le secret d’administration. Le frontend ne contient que la clé publique nécessaire à la vérification du jeton.

## 7. PVGIS : intégration recommandée

PVGIS est la source appropriée pour améliorer les données solaires. Le JRC publie une API non interactive avec les outils `PVcalc`, `seriescalc`, `tmy` et d’autres fonctions. Elle accepte GET, retourne notamment JSON, CSV et EPW selon l’outil, et impose une limite documentée de 30 appels par seconde et par adresse IP. Le JRC précise également que les appels AJAX directs depuis un navigateur ne sont pas autorisés.

Il faut donc éviter un appel PVGIS directement depuis le frontend. Deux approches sont possibles :

- le Worker sert de proxy serveur et cache les réponses par latitude, longitude et paramètres ;
- une phase de préparation télécharge les données utiles et les embarque localement dans l’application.

Pour rester proche de zéro coût et préserver le hors ligne, la meilleure combinaison est : recherche PVGIS en ligne pour les nouveaux lieux, cache local du résultat, puis conservation du dernier résultat utilisable hors ligne. Une donnée TMY ou une série horaire peut être exportée en JSON ou EPW, avec la source, la version PVGIS, les coordonnées et la date de récupération enregistrées dans le projet.

Il faut afficher clairement que les données PVGIS sont des estimations météorologiques et non une garantie de production réelle. Les appels doivent être mis en cache afin d’éviter de dépasser les limites du service public.

## 8. PVsyst : ce qui est possible et ce qui ne l’est pas

PVsyst est un logiciel commercial de conception et de simulation. Sa documentation indique qu’il produit des résultats mensuels, journaliers, horaires ou sub-horaires et qu’il permet d’importer des données météo depuis plusieurs sources ou des fichiers personnalisés. Elle indique aussi que PVGIS fournit des données mensuelles qui doivent être transformées pour certains usages PVsyst.

Il ne faut pas copier la base propriétaire de PVsyst dans EnerTech ni présenter une fonction comme une intégration PVsyst officielle sans vérifier la licence et l’autorisation. La voie sûre est :

- importer des fichiers CSV ou EPW appartenant au client ;
- importer des exports que le client a le droit d’utiliser ;
- documenter la source, le format et les unités ;
- construire dans EnerTech des calculs propres et documentés ;
- utiliser PVGIS comme source ouverte de données solaires quand une source distante est nécessaire.

Une compatibilité d’import avec les exports autorisés par l’utilisateur est envisageable. Une reproduction des modèles, composants ou bases de PVsyst nécessite une analyse juridique et technique séparée.

## 9. Accessibilité et facilité d’utilisation

Les améliorations prioritaires sont : écran de licence court et lisible, gros boutons tactiles, messages d’erreur précis, champs correctement étiquetés, navigation au clavier, contraste renforcé, tailles de texte adaptables, prise en charge des lecteurs d’écran, unités visibles, sauvegarde automatique locale et export de secours facile à trouver.

L’écran de licence doit expliquer clairement : activation en ligne requise, nombre d’appareils autorisés, période hors ligne, procédure de remplacement et moyen de contacter le vendeur. Il ne doit pas afficher un message technique tel que « erreur de stockage » lorsqu’il s’agit d’un refus d’activation ou d’un partage de fichier.

## 10. Coût et risques

Coût initial possible : zéro euro de services, si les quotas gratuits sont disponibles et si les conditions d’utilisation autorisent le cas commercial. Les coûts futurs possibles sont le domaine, un plan Vercel commercial si nécessaire, les dépassements Cloudflare, le support, la signature des applications et la maintenance.

Ce qui est garanti techniquement : validation serveur d’une clé, limite d’une activation en base, signature du jeton, absence de stockage des projets dans la base de licences.

Ce qui est une protection raisonnable : identité Web Crypto, attestation hors ligne, Turnstile, limitation des réinitialisations, masquage des fonctions métier avant activation.

Ce qui reste contournable : modification du frontend, suppression du stockage navigateur, copie d’un profil, rétro-ingénierie d’une application distribuée et partage d’un appareil déjà activé.

## 11. Décisions à approuver avant implémentation

1. Autoriser l’activation initiale en ligne.
2. Choisir la période hors ligne : recommandation de 90 jours.
3. Confirmer la règle : une licence individuelle et une activation active.
4. Définir le nombre de remplacements gratuits par client.
5. Confirmer que le vendeur gère l’émission, la révocation et le remplacement.
6. Vérifier le droit d’utiliser Vercel pour un produit commercial, ou déplacer le frontend vers un hébergement autorisé.
7. Choisir Cloudflare Worker + D1 + Turnstile comme service de licences sans coût au démarrage.
8. Autoriser PVGIS comme source de données, avec proxy/cache et mention de provenance.
9. Limiter PVsyst à l’import de fichiers dont le client possède les droits, sans copier sa base propriétaire.
10. Autoriser l’implémentation après validation de cette conception.

## Références

[1]: https://vercel.com/legal/terms "Vercel Terms of Service and Hobby Plan"
[2]: https://developers.cloudflare.com/workers/platform/pricing/ "Cloudflare Workers pricing and Free plan limits"
[3]: https://developers.cloudflare.com/d1/platform/limits/ "Cloudflare D1 platform limits"
[4]: https://developers.cloudflare.com/turnstile/plans/ "Cloudflare Turnstile plans"
[5]: https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/using-pvgis-5/api-non-interactive-service_en "European Commission JRC PVGIS API"
[6]: https://www.pvsyst.com/help/meteo-database/import-meteo-data/pvgis-meteorological-data.html "PVsyst PVGIS meteorological data"
[7]: https://www.pvsyst.com/help/ "PVsyst official documentation overview"
