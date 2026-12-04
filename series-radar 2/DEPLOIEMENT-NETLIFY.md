# Mettre SERIES RADAR en ligne gratuitement (Netlify + Turso + GitHub)

Trois services gratuits travaillent ensemble :

- **Netlify** affiche l'application.
- **Turso** garde la base de données (comptes, goûts, alertes). Netlify ne peut pas enregistrer de fichiers, c'est pour ça que la première version renvoyait une erreur.
- **GitHub Actions** fait tourner le radar toutes les 6 heures et envoie les résumés. Netlify coupe tout traitement au bout de quelques secondes, trop peu pour un passage complet.

Compte environ 20 minutes.

## 1. Mettre le code sur GitHub

1. Crée un dépôt sur [github.com/new](https://github.com/new) (privé, c'est possible).
2. Envoie-y le contenu du dossier `series-radar` (avec le dossier caché `.github`). Le plus simple : sur la page du dépôt vide, « uploading an existing file », puis glisse tous les fichiers. Ne mets **pas** les dossiers `node_modules`, `.next`, `data` ni le fichier `.env`.

## 2. Créer la base Turso

1. Crée un compte sur [turso.tech](https://turso.tech) (offre gratuite).
2. Crée une base (« Create Database »), dans la région la plus proche (Europe).
3. Sur la page de la base, copie :
   - l'**URL**, qui commence par `libsql://`
   - un **jeton** : « Generate Token », accès lecture et écriture, sans expiration.

## 3. Préparer les clés

- **TMDB** (vraies séries) : compte gratuit sur [themoviedb.org](https://www.themoviedb.org/settings/api), copie l'« API Read Access Token ».
- **Notifications push** : sur ton ordinateur, dans le dossier du projet, `npm install` puis `npm run vapid`. Garde les deux clés affichées.
- **CRON_SECRET** : invente une longue phrase de passe.
- Facultatif : `ANTHROPIC_API_KEY` (analyse IA), réglages SMTP (e-mails).

## 4. Déployer sur Netlify

1. Sur Netlify : « Add new site », « Import an existing project », choisis GitHub puis ton dépôt.
2. Netlify lit `netlify.toml` tout seul : ne modifie pas la commande de build.
3. **Avant de lancer le déploiement**, ouvre « Environment variables » et ajoute :

| Nom | Valeur |
|---|---|
| `TURSO_DATABASE_URL` | l'URL `libsql://…` |
| `TURSO_AUTH_TOKEN` | le jeton Turso |
| `TMDB_READ_TOKEN` | le jeton TMDB |
| `TMDB_LANGUAGE` | `fr-FR` |
| `VAPID_PUBLIC_KEY` | clé publique |
| `VAPID_PRIVATE_KEY` | clé privée |
| `VAPID_SUBJECT` | `mailto:ton@email.com` |
| `CRON_SECRET` | ta phrase de passe |
| `APP_URL` | l'adresse du site, par ex. `https://series-radar.netlify.app` |

4. Déploie. La base est créée automatiquement pendant le build.
5. Si tu as déjà déployé une première fois sans ces variables : ajoute-les, puis « Deploys », « Trigger deploy », « Clear cache and deploy site ».

Si tu changes ensuite l'adresse du site, mets `APP_URL` à jour et redéploie.

## 5. Activer le radar automatique (GitHub Actions)

Sur GitHub, dans ton dépôt : **Settings**, **Secrets and variables**, **Actions**, **New repository secret**. Crée les mêmes secrets qu'au point 4 (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `TMDB_READ_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `APP_URL`, et les facultatifs).

Pour vérifier tout de suite : onglet **Actions**, « Radar », **Run workflow**. Le passage doit se terminer en vert. Ensuite il tourne seul toutes les 6 heures, et les résumés partent chaque matin.

À savoir : GitHub met en pause les tâches planifiées d'un dépôt resté 60 jours sans aucune modification. Il prévient par e-mail ; un clic sur « Enable workflow » suffit à relancer.

## 6. Installer sur ton téléphone

Ouvre l'adresse Netlify sur ton téléphone :

- **iPhone** (Safari) : Partager, puis « Sur l'écran d'accueil ». Ouvre l'app depuis l'icône, puis Réglages, « Activer sur cet appareil ».
- **Android** (Chrome) : touche « Installer » quand l'app le propose, puis active les notifications dans Réglages.

Dans Réglages, choisis « Immédiates » pour être prévenu dès qu'une série compatible sort.

## En cas d'erreur

- **Erreur 500 ou 502 à l'ouverture** : dans Netlify, « Logs », « Functions ». Le message « Base de données non configurée » signifie que les variables Turso manquent ou que le site n'a pas été redéployé après leur ajout.
- **Le build échoue sur « Échec de la migration »** : l'URL ou le jeton Turso est incorrect.
- **Bandeau « Mode démo »** : `TMDB_READ_TOKEN` manque sur Netlify.
- **Pas de notifications** : vérifie que le passage GitHub Actions est vert, que les clés VAPID sont identiques sur Netlify et GitHub, et que l'app est installée sur l'écran d'accueil (obligatoire sur iPhone).
