# DeepWebScraper backend — fondation

Fondation du backend NestJS/TypeScript strict : validation de configuration, sécurité HTTP de base, Swagger, limitation de débit, logs Pino, service Prisma et schéma PostgreSQL initial. Les fonctionnalités de collecte restent à implémenter par étapes ; aucun endpoint de scraping n'est simulé.

## Prérequis

- Node.js 20+ (l'image Docker utilise Node 22)
- npm
- Docker et Docker Compose (pour PostgreSQL et Redis)

## Démarrage local

```bash
cd backend
cp .env.example .env
```

Renseignez `POSTGRES_PASSWORD` et `REDIS_PASSWORD` dans `.env`, puis adaptez `DATABASE_URL` et `REDIS_URL` en conséquence. Générez des secrets dédiés et aléatoires avant toute exposition réseau. Démarrez les dépendances :

```bash
docker compose up -d postgres redis
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
```

L'API répond sur `http://localhost:3000/api/health`; Swagger est disponible sur `http://localhost:3000/api/docs`.

## Docker Compose complet

`docker-compose.yml` attend les secrets via `.env`. Les ports des services sont liés à `127.0.0.1` pour éviter de les exposer directement au réseau public.

```bash
cd backend
cp .env.example .env
# Ajouter POSTGRES_PASSWORD et REDIS_PASSWORD, puis définir des URLs cohérentes
# DATABASE_URL=postgresql://deepwebscraper:<mot-de-passe>@postgres:5432/deepwebscraper?schema=public
# REDIS_URL=redis://:<mot-de-passe>@redis:6379
docker compose up --build -d
```

Appliquez les migrations avant de mettre en service : `docker compose run --rm api npx prisma migrate deploy`.

## Données

`prisma/schema.prisma` décrit les entités initiales utilisateurs, sessions, clés API, cibles, règles d'extraction, jobs, journaux, résultats, proxys autorisés, planifications, audits et notifications. Le fichier est le schéma source; les migrations SQL générées par Prisma seront ajoutées au fur et à mesure des étapes de validation.

## Limites de cette étape

Cette branche contient la fondation et le schéma, pas encore l'authentification, les workers BullMQ, les modules CRUD ou le moteur d'extraction. Le point `/api/health` indique uniquement que le processus HTTP répond; il ne constitue pas encore un contrôle de disponibilité PostgreSQL/Redis. Les vérifications SSRF, l'isolation réseau des workers, la gestion effective des secrets chiffrés et l'autorisation des cibles devront être implémentées avant tout traitement de collecte. Toute collecte future devra rester autorisée, respecter robots.txt et les conditions du site, et ne jamais contourner les contrôles d'accès.
