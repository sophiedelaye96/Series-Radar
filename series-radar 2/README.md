# Series Radar

**Stop searching. Start watching.**

Un radar personnel de séries TV : il apprend tes goûts, surveille les sorties sur Netflix, Prime Video, Disney+, Apple TV+, Max, Paramount+, Canal+ et les autres, et te prévient quand une série est faite pour toi.

> **Mise en ligne gratuite sur Netlify** : suis le guide pas à pas [DEPLOIEMENT-NETLIFY.md](DEPLOIEMENT-NETLIFY.md) (Netlify + base Turso + radar automatique via GitHub Actions).

## Démarrage rapide (sur ton ordinateur)

```bash
npm install
cp .env.example .env      # puis renseigne les clés (voir plus bas)
npm run build && npm start   # ou : npm run dev
npm run worker            # dans un second terminal : surveillance automatique
```

Ouvre http://localhost:3000, crée un compte, décris tes goûts.
Sans Turso, la base est un fichier local (`data/series-radar.db`), créé et migré automatiquement au premier lancement.

### Mode démo

Sans `TMDB_READ_TOKEN`, l'application fonctionne avec **28 séries entièrement fictives**. Un bandeau en haut de chaque page, un badge « Démo » sur chaque affiche et une mention sur chaque fiche le signalent. Aucune donnée fictive n'est jamais présentée comme réelle.

## Sur téléphone

SERIES RADAR est conçu d'abord pour le téléphone : barre d'onglets en bas (Radar, Rechercher, Mes séries, Mes goûts), alertes et réglages en haut, cartes tactiles, panneaux glissants pour les actions (« Ça m'intéresse », « Déjà vu » avec note, « Pas intéressé », « Ne plus me recommander ce genre »), barre d'action fixe sur chaque fiche, retour haptique, respect des encoches et de la barre d'accueil.

### Installer l'app (le plus simple)

L'application est une **PWA** : une fois le serveur en ligne en HTTPS, ouvre son adresse sur le téléphone.
- **iPhone** (Safari) : bouton Partager, puis « Sur l'écran d'accueil ». Les notifications push fonctionnent dans l'app installée (iOS 16.4 et plus).
- **Android** (Chrome) : l'app propose elle-même « Installer ».

L'app s'ouvre alors en plein écran avec sa propre icône, affiche un écran dédié hors connexion et reçoit les alertes push.

### Applications iOS et Android (App Store, Google Play)

Le projet inclut une configuration **Capacitor** (`capacitor.config.ts`) qui emballe l'app dans une coquille native chargeant ton serveur :

```bash
APP_URL=https://ton-domaine npm run app:android   # nécessite Android Studio
APP_URL=https://ton-domaine npm run app:ios       # nécessite un Mac avec Xcode
```

À savoir avant de publier sur les stores :
- Dans la coquille native, les notifications passent par APNs (Apple) et FCM (Google), pas par le Web Push : il faudra ajouter le plugin `@capacitor/push-notifications` et un compte Firebase. Ce branchement n'est pas encore fait ; en attendant, la PWA installée reçoit les notifications.
- Apple peut refuser une app qui n'est qu'un site emballé ; ajouter les notifications natives aide à franchir la validation.

## Configuration (`.env`)

| Variable | Rôle | Obligatoire |
|---|---|---|
| `TMDB_READ_TOKEN` | Jeton « API Read Access Token » gratuit sur [themoviedb.org](https://www.themoviedb.org/settings/api). Active les vraies séries, affiches, dates, notes et disponibilités (JustWatch via TMDB). | Pour les vraies données |
| `TMDB_LANGUAGE` | Langue des métadonnées (`fr-FR` par défaut) | Non |
| `ANTHROPIC_API_KEY` | Active l'analyse fine par IA (ambiance, rythme, narration de chaque série) et le portrait de goûts | Non |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Notifications push. Génère-les avec `npm run vapid` | Pour le push |
| `SMTP_*`, `MAIL_FROM` | Envoi des e-mails (alertes et résumés) | Pour l'e-mail |
| `CRON_SECRET` | Protège `/api/cron/scan` et `/api/cron/digest` | Si cron HTTP |
| `APP_URL` | URL publique (liens dans les notifications) | En production |

Les notifications push exigent HTTPS en production (localhost est accepté en développement).

## Fonctionnalités

- **Comptes** : inscription, connexion, sessions sécurisées (cookie httpOnly, jeton haché en base).
- **Profil de goûts** : séries adorées / vues / en cours / abandonnées / à voir, notes sur 10, genres préférés et exclus, langues, pays de production, acteurs et créateurs, plateformes et pays de disponibilité.
- **Tableau de bord** : la meilleure correspondance du jour, puis *Le radar du jour*, *Bientôt disponibles*, *Nouvelles saisons*, *Vous pourriez aimer* et *Les pépites cachées*. Chaque carte montre l'affiche, l'année, la plateforme, la note, le score de compatibilité et la raison de la recommandation.
- **Quatre retours sur chaque recommandation** : « Ça m'intéresse », « Déjà vu » (avec note facultative), « Pas intéressé », « Ne plus me recommander ce genre ». Chacun modifie immédiatement le profil.
- **Fiche série** : synopsis, saisons, dates (avec « date non confirmée » quand c'est le cas), bande-annonce, notes TMDB, critiques, lien IMDb, plateformes avec lien vers chacune, création et distribution, séries similaires reclassées selon tes goûts, explication détaillée.
- **Surveillance automatique** (toutes les 6 h) : nouvelles séries annoncées, premières, nouvelles saisons, saisons annoncées, dates reportées, arrivées sur une plateforme.
- **Notifications** : centre d'alertes dans l'app, push Web, e-mail ; mode immédiat, résumé quotidien ou hebdomadaire ; seuil de compatibilité ; choix des plateformes surveillées.
- **Mes goûts** : ce que le moteur a retenu (traits, genres, thèmes, créateurs, interprètes, origines) et, avec l'IA, un portrait rédigé.
- Interface sombre pensée pour le téléphone, également confortable sur tablette et ordinateur, installable comme application.

## Le moteur de recommandation

`src/lib/reco/engine.ts` — filtrage par contenu, explicable, sans boîte noire :

1. Chaque série devient un vecteur pondéré (TF-IDF) de **jetons** : genres fins (dérivés des genres *et* des mots-clés, pour distinguer thriller, espionnage, historique…), **traits qualitatifs** (ambiance, rythme, narration, personnages, esthétique, thèmes — vocabulaire contrôlé, étiqueté par l'IA), thèmes, créateurs, distribution, langue, pays, diffuseur, époque.
2. Le profil = somme des séries notées / aimées (profil positif) et rejetées / abandonnées (profil négatif), plus les préférences déclarées.
3. Score = proximité au profil positif − proximité au profil négatif, ajusté par la qualité et la disponibilité sur tes plateformes. Le pourcentage est calibré sur tes favorites : une série aussi proche de ton profil que celles que tu adores affiche environ 90 %.
4. Le classement final utilise un re-classement **MMR** (pertinence contre diversité) et réserve des **« pas de côté »** : séries hors de tes genres dominants mais reliées par un trait, un thème ou une personne.

Deux séries d'un même genre peuvent donc obtenir des scores très différents : c'est l'ambiance, le rythme, les thèmes et les auteurs qui comptent le plus.

## Planification

- `npm run worker` : processus permanent (scan toutes les 6 h, résumé quotidien à 9 h, hebdomadaire le lundi). Fuseau : `TZ` (défaut Europe/Brussels).
- Sur Netlify : GitHub Actions (`.github/workflows/radar.yml`) lance le passage toutes les 6 h et les résumés ; voir le guide de déploiement.
- Ou cron HTTP : `GET /api/cron/scan` et `GET /api/cron/digest?kind=daily|weekly` avec l'en-tête `Authorization: Bearer <CRON_SECRET>`.
- Ponctuel : `npm run scan`, `npm run digest:daily`, ou le bouton « Lancer un passage maintenant » dans Réglages.

## Architecture

```
src/
  app/                 pages (App Router) et server actions
    (auth)/            connexion, inscription
    (app)/             radar, fiche série, mes séries, mes goûts, recherche, alertes, réglages
    onboarding/        assistant de premier lancement
    api/               recherche, personnes, plateformes, push, cron
  components/          interface
  lib/
    sources/           DataSource : tmdb.ts (réel), demo.ts (fictif) — ajoute ta source ici
    reco/              moteur, jetons, sections du tableau de bord
    radar/             surveillance, détection d'événements, constitution du vivier
    notify/            push, e-mail, résumés
    ai/                étiquetage qualitatif et portrait (API Anthropic, optionnel)
    schema.ts, db.ts   Drizzle ORM + libSQL (Turso en ligne, fichier en local)
scripts/               worker, scan ponctuel, génération VAPID
tests/                 tests du moteur et de la détection (npm test)
```

**Ajouter une source de données** : implémente l'interface `DataSource` (`src/lib/sources/types.ts`) et sélectionne-la dans `src/lib/sources/index.ts`. Une source de disponibilité dédiée peut compléter TMDB sans toucher au moteur.

**Base de données** : libSQL (compatible SQLite) via Drizzle ORM. En ligne : Turso (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`), migrée au déploiement par `npm run db:migrate`. En local : un fichier, migré au démarrage.

**Docker** : `docker build -t series-radar . && docker run -p 3000:3000 -v radar-data:/data --env-file .env series-radar` (serveur et worker dans le même conteneur).

## Sources et fiabilité

- Métadonnées, dates et notes : [TMDB](https://www.themoviedb.org) — *This product uses the TMDB API but is not endorsed or certified by TMDB.*
- Disponibilités streaming : JustWatch via TMDB.
- Une date absente de la source est affichée « Date non confirmée », jamais estimée.
- Les liens vers les plateformes ouvrent leur recherche sur le titre : les API publiques ne donnent pas de lien direct fiable vers chaque série.
