# DeepWebScraper — Backend

API et moteur de scraping **NestJS 10 / TypeScript strict** pour la plateforme DeepWebScraper.
Ce dépôt contient uniquement le backend : il expose une API REST (Swagger), un canal temps réel
Socket.IO et des workers de scraping (Playwright + Cheerio), prêts à être consommés par un frontend Vue 3.

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Variables d'environnement](#variables-denvironnement)
- [Base de données](#base-de-données)
- [Lancement](#lancement)
- [API](#api)
- [Temps réel](#temps-réel)
- [Sécurité](#sécurité)
- [Tests](#tests)
- [Docker](#docker)
- [Limites connues](#limites-connues)

## Fonctionnalités

- **Authentification** : Argon2id, JWT access court + refresh rotatif en base (sessions révocables,
  détection de réutilisation), 2FA TOTP, clés API `X-API-Key`, verrouillage anti brute-force.
- **Rôles** : `ADMIN`, `ANALYST`, `READER`, `VIEWER` avec guards globaux (`JwtAuthGuard`,
  `RolesGuard`, `ApiKeyGuard`) et décorateurs `@Public()` / `@Roles()`.
- **Cibles** : CRUD, domaines autorisés, profondeur, délais, cookies/headers chiffrés,
  vérification `/verify` (accessibilité + `robots.txt`).
- **Extracteurs** : règles `CSS`, `XPATH`, `REGEX` par champ, transformations
  (`trim`, `lower`, `upper`, `replace`, `number`, `date`, `url`, `boolean`, `stripHtml`,
  `collapseWhitespace`), validations (`required`, `email`, `url`, `number`, `date`, `regex`),
  test ad hoc `POST /extractors/test` et test sur cible réelle `POST /extractors/:id/test`.
- **Jobs** : création avec quotas, file BullMQ (priorités), start/pause/resume/cancel/retry,
  progression, journaux, reprise après erreur, contrôle coopératif par Redis.
- **Scraping** : rendu Playwright (JS) ou requête HTTP/Cheerio (statique), parcours BFS borné
  (profondeur, pages, durée), déduplication, pagination, respect de `robots.txt`,
  interception SSRF de **toutes** les requêtes du navigateur.
- **Résultats** : pagination, filtres, recherche plein texte PostgreSQL, comparaison entre deux
  jobs, export JSON / NDJSON / CSV / XLSX en flux.
- **Planification** : cron avec fuseau horaire, détection de changements, notification
  temps réel et webhook signé HMAC-SHA256.
- **Temps réel** : namespace Socket.IO `/ws`, rooms par utilisateur et par job, notifications.
- **Exploitation** : health checks (`/health`, `/health/live`, `/health/ready`, `/health/summary`),
  métriques Prometheus (`/metrics`), journalisation Pino, audit de sécurité en base.

## Architecture

```
src/
├── auth/           inscription, connexion, refresh, 2FA, clés API, guards
├── users/          profils, quotas, rôles, activation, clés API
├── targets/        cibles de scraping + vérification robots.txt
├── extractors/     CRUD extracteurs, règles, tests d'extraction
├── scraper/        moteur : Playwright, fetcher, robots, BFS, worker BullMQ
│   └── extraction/ moteur CSS/XPath/regex, transformations, validations
├── jobs/           cycle de vie des jobs, file BullMQ, contrôle pause/annulation
├── proxies/        gestion des proxys (chiffrés) + test de santé
├── results/        lecture, filtres, recherche plein texte, comparaison
├── exports/        flux JSON/NDJSON/CSV/XLSX + webhooks signés
├── scheduler/      cron, détection de changements
├── gateway/        Socket.IO + notifications
├── audit/          journal d'audit
├── health/         santé applicative + métriques Prometheus
└── common/         config, crypto AES-256-GCM, SSRF, Redis, filtres, DTO, utils
```

Modes de déploiement (`PROCESS_MODE`) :

| Mode | Contenu |
| --- | --- |
| `api` (défaut) | HTTP + Swagger + Socket.IO + planificateur cron, **sans** worker BullMQ |
| `worker` | Worker BullMQ + planificateur (détection de changements), **sans** HTTP |
| `all` | Tout dans un seul processus (développement) |

L'API et le worker partagent PostgreSQL, Redis et le même code : les événements
`job.completed` / `job.failed` transitent par `EventEmitter2`, donc la détection de changements
fonctionne même lorsque le worker tourne dans un autre conteneur.

## Prérequis

- Node.js ≥ 20 (développé et vérifié sur Node 24)
- PostgreSQL ≥ 14
- Redis ≥ 6
- Chromium pour Playwright (`npm run playwright:install`) — uniquement pour les cibles `DYNAMIC`

## Installation

```bash
cd backend
npm ci
cp .env.example .env          # puis renseigner les secrets
npm run prisma:generate
npm run prisma:deploy         # applique les migrations
npm run prisma:seed           # crée le compte administrateur
```

## Variables d'environnement

Voir `.env.example` (commenté). Variables indispensables :

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | `postgresql://user:pass@host:5432/deepwebscraper?schema=public` |
| `REDIS_URL` ou `REDIS_HOST`/`REDIS_PORT` | `redis://localhost:6379` (URL prioritaire) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | ≥ 32 caractères, distincts |
| `ENCRYPTION_KEY` | 64 hex ou base64 de 32 octets (chiffrement AES-256-GCM) |
| `CORS_ORIGINS` | origines autorisées, séparées par des virgules |
| `PROCESS_MODE` | `api`, `worker` ou `all` |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | compte initial (mot de passe ≥ 10 caractères, majuscule + minuscule + chiffre) |

La validation d'environnement (`src/config/env.validation.ts`) refuse le démarrage si une
variable critique est absente ou invalide.

Générer les secrets :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"  # JWT secrets
```

## Base de données

Le schéma Prisma (`prisma/schema.prisma`) couvre : `User`, `Session`, `ApiKey`, `Target`,
`Extractor`, `ExtractorRule`, `Job`, `JobLog`, `Result`, `Proxy`, `Schedule`, `AuditLog`,
`Notification` — clés UUID, index sur les colonnes filtrées, contraintes d'unicité
(`results(jobId, contentHash)`, `extractor_rules(extractorId, field)`), timestamps et soft delete
(`deletedAt`).

Deux migrations :

1. `20260101000000_init` — schéma complet ;
2. `20260101000100_fulltext_search` — index GIN de recherche plein texte et index de parcours.

```bash
npm run prisma:migrate     # développement (génère une migration)
npm run prisma:deploy      # production (applique les migrations existantes)
npm run prisma:status      # état des migrations
```

## Lancement

```bash
npm run start:dev                 # API en mode watch (PROCESS_MODE=api par défaut)
PROCESS_MODE=worker npm run start:prod   # worker séparé
npm run build && npm run start:prod      # production
```

- API : `http://localhost:3000/api/v1`
- Swagger : `http://localhost:3000/docs`
- Métriques : `http://localhost:3000/api/v1/metrics`

## API

Toutes les routes sont préfixées par `/api/v1`. Authentification : `Authorization: Bearer <accessToken>`
ou `X-API-Key: <clé>` (routes non publiques).

### Authentification — `/auth`

| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/auth/register` | Inscription (10 req/min) |
| POST | `/auth/login` | Connexion, renvoie access + refresh |
| POST | `/auth/refresh` | Rotation du refresh token (détection de réutilisation) |
| POST | `/auth/logout` | Révocation de la session |
| GET | `/auth/me` | Profil et session courante |
| POST | `/auth/2fa/setup` | Génère le secret TOTP |
| POST | `/auth/2fa/enable` | Active la 2FA (code à 6 chiffres) |
| POST | `/auth/2fa/disable` | Désactive la 2FA |

### Utilisateurs — `/users`

`GET /users` (ADMIN), `GET /users/me/api-keys`, `POST /users/me/api-keys`,
`DELETE /users/me/api-keys/:keyId`, `POST /users` (ADMIN), `GET /users/:id`,
`PATCH /users/:id`, `DELETE /users/:id` (ADMIN).

### Cibles — `/targets`

`POST /targets`, `GET /targets`, `GET /targets/:id`, `PATCH /targets/:id`,
`DELETE /targets/:id`, `POST /targets/:id/verify`.

### Extracteurs — `/extractors`

`POST /extractors`, `GET /extractors`, `POST /extractors/test` (test ad hoc),
`GET /extractors/:id`, `PATCH /extractors/:id`, `DELETE /extractors/:id`,
`POST /extractors/:id/test`.

### Jobs — `/jobs`

`POST /jobs`, `GET /jobs`, `GET /jobs/:id`, `GET /jobs/:id/logs`, `POST /jobs/:id/start`,
`POST /jobs/:id/pause`, `POST /jobs/:id/resume`, `POST /jobs/:id/cancel`, `POST /jobs/:id/retry`.

### Résultats — `/results`

`GET /results` (filtres : job, cible, recherche plein texte, dates, pagination),
`GET /results/export` (`format=json|ndjson|csv|xlsx`), `GET /results/compare` (deux jobs),
`GET /results/:id`.

### Proxys — `/proxies`

`GET /proxies`, `POST /proxies` (ADMIN), `GET /proxies/health`, `DELETE /proxies/:id` (ADMIN).
Les identifiants sont chiffrés (AES-256-GCM) et jamais renvoyés en clair.

### Planifications — `/schedules`

`POST /schedules`, `GET /schedules`, `GET /schedules/:id`, `PATCH /schedules/:id`,
`DELETE /schedules/:id`, `POST /schedules/:id/run`.

### Notifications — `/notifications`

`GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`.

### Audit et système

`GET /audit` (ADMIN, ANALYST), `GET /health`, `GET /health/live`, `GET /health/ready`,
`GET /health/summary`, `GET /metrics`.

## Temps réel

Socket.IO, namespace `/ws`, authentification par `accessToken` dans le handshake :

```ts
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/ws', {
  auth: { token: accessToken },
  transports: ['websocket'],
});

socket.on('job.progress', (payload) => { /* { jobId, progress, pagesScraped, itemsScraped } */ });
socket.on('job.completed', (payload) => { /* résumé du job */ });
socket.on('notification', (payload) => { /* notification persistée */ });
```

Les rooms sont isolées par utilisateur (`user:<id>`) et par job (`job:<id>`).

## Sécurité

- **Validation stricte** : `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`,
  `transform`), DTO `class-validator` sur chaque route.
- **Injection SQL** : Prisma et SQL paramétré (`Prisma.sql`, `Prisma.join`) uniquement.
- **XSS** : aucune donnée extraite n'est injectée en HTML côté API ; l'échappement CSV est appliqué.
- **SSRF** : `UrlSafetyService` (protocoles, identifiants, `localhost`, IP privées/loopback/
  link-local/multicast, métadonnées cloud, résolution DNS) + interception de **toutes** les
  requêtes Playwright, refus des redirections hors domaine, webhooks vérifiés.
- **Secrets** : cookies, en-têtes, identifiants proxy et secrets webhook chiffrés AES-256-GCM,
  clés API stockées hachées, refresh tokens stockés en SHA-256.
- **Brute-force** : verrouillage temporaire du compte, `@Throttle` sur les routes d'authentification.
- **Transport** : Helmet, CORS restreint aux origines configurées.
- **Isolation** : worker séparé, concurrence Playwright bornée, limites de profondeur/pages/durée.
- **Audit** : chaque action sensible est journalisée (`AuditLog`) avec utilisateur, IP et métadonnées.

### Périmètre d'usage

Le moteur n'implémente **aucun** contournement de CAPTCHA, de blocage ou de contrôle d'accès, et
n'effectue pas de rotation de proxys pour échapper à un blocage. `robots.txt` est respecté par
défaut, l'authentification sur un site n'est possible que pour un compte dont l'utilisateur
dispose l'autorisation (configuration explicite de la cible).

## Tests

```bash
npm run typecheck           # tsc --noEmit
npm test                    # tests unitaires (moteur d'extraction, crypto, SSRF, CSV, Argon2)
npm run test:integration    # PostgreSQL + Redis reels (necessite DATABASE_URL migre)
npm run test:e2e            # API complete (necessite DATABASE_URL + REDIS_URL)
```

Les suites d'intégration et e2e sont automatiquement ignorées si `DATABASE_URL` / `REDIS_URL`
ne sont pas définis.

`test/integration/scrape-job.int-spec.ts` exécute un job complet de bout en bout : API → file
BullMQ → worker → scraping (site statique paginé puis page rendue par Chromium) → extraction →
PostgreSQL → API résultats → export CSV. Il démarre un site local, active
`SCRAPER_ALLOW_PRIVATE_NETWORKS` (drapeau réservé au développement) et nécessite Chromium
(`npm run playwright:install`).

## Docker

```bash
cp .env.example .env
docker compose up --build
```

`docker-compose.yml` démarre PostgreSQL, Redis, l'API (`PROCESS_MODE=api`, port 3000) et le worker
(`PROCESS_MODE=worker`). Le `Dockerfile` multi-étapes installe Chromium et ses dépendances
système, applique `prisma migrate deploy` au démarrage puis lance le processus.

## Limites connues

- Le rendu dynamique (`DYNAMIC`) exige Chromium : sans `npm run playwright:install`, seules les
  cibles `STATIC` fonctionnent.
- Le contrôle pause/annulation est coopératif : un job en cours s'arrête à la fin de la page
  traitée.
- XPath est évalué via jsdom (DOM Level 3) : les expressions contenant des préfixes de namespace
  personnalisés ne sont pas supportées.
