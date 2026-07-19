# Guide de l’API REST

Le document OpenAPI est publié sur `/v3/api-docs` et Swagger UI sur `/swagger-ui.html`. Toutes les routes applicatives commencent par `/api/v1`. Les erreurs respectent `application/problem+json` avec un code stable, un identifiant de corrélation et un message sûr en français.

## Authentification

- `GET /auth/banks` pour les banques actives disponibles à l’inscription
- `POST /auth/register` avec `name`, `email`, `password` et `bankId`
- `POST /auth/login`, `/auth/refresh`, `/auth/logout` et `/auth/change-password`
- `GET /auth/me`

Le jeton d’accès RS256 reste en mémoire dans le navigateur. Le jeton de renouvellement est haché dans Oracle, renouvelé à chaque usage et transporté dans un cookie HttpOnly SameSite. Un compte créé avec un mot de passe temporaire ne peut appeler aucune fonction métier avant de le remplacer.

## Administration

- `GET /admin/participants` et `/admin/audit`
- `POST /admin/organizations`
- `PATCH /admin/participants/{id}/status`
- `POST /admin/participants/{id}/funding`
- `POST /admin/banks/{id}/settlement-funding`
- `GET /admin/outbox` et `POST /admin/outbox/{id}/retry`

Le financement propriétaire est limité aux banques et sociétés. Le compte de règlement bancaire est initialisé séparément et sert uniquement au traitement des dépôts et retraits. L’administration ne crédite pas directement les clients.

## Courtage, conservation et financement

- `GET /funding/me`
- `POST /funding/requests` avec `{ "type": "DEPOSIT|WITHDRAWAL", "amount": 1000 }`
- `POST /funding/requests/{id}/cancel`
- `GET /bank/funding-summary` et `/bank/funding-requests`
- `POST /bank/funding-requests/{id}/approve`
- `POST /bank/funding-requests/{id}/reject` avec `{ "reason": "..." }`
- `GET` et `POST /bank-change-requests`
- `POST /bank-change-requests/{id}/approve`, `/reject` ou `/cancel`

Un dépôt débite le compte de règlement, crédite le compte espèces client et augmente le total cantonné. Un retrait applique les mouvements inverses. L’approbation verrouille tous les comptes concernés et les écritures sont validées atomiquement dans Oracle.

## Marché et transactions

- `GET /instruments`, `/offers` et `/offers/mine`
- `POST /company/instruments`
- `PATCH /company/instruments/{id}/supply` et `/price`
- `POST /offers` et `/offers/{id}/cancel`
- `POST /offers/{offerId}/executions` avec `{ "quantity": 10 }` et l’en-tête `Idempotency-Key`
- `GET /portfolio`, `/trades` et `/trades/{id}`
- `GET /ledger/trades/{tradeId}/verify`

L’organisation et le portefeuille actifs proviennent toujours de l’identité authentifiée. Un corps de requête ne peut jamais choisir le participant au nom duquel agir.
