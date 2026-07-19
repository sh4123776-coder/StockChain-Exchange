# StockChain Exchange

StockChain Exchange est une plateforme PFE de démonstration pour l’émission et la négociation d’actions entre sociétés, banques et clients. Oracle constitue la source transactionnelle de vérité ; Hyperledger Fabric conserve une preuve infalsifiable de chaque transaction validée.

Pour installer le projet sans connaissances techniques, suivre le [guide d’installation facile](docs/INSTALLATION_FACILE.md).

## Organisation du dépôt

- `frontend/` : interface Angular 22 en français.
- `backend/` : monolithe modulaire Java 21 / Spring Boot 4.1.
- `blockchain/` : contrat intelligent TypeScript de preuve de transaction.
- `infra/` : réseau Fabric à trois organisations et configuration Docker.
- `tests/` : scénario de charge concurrente avec k6.
- `docs/` : architecture, API, analyse des sources et guide de recette.

## Démarrage rapide

1. Copier `.env.example` vers `.env` et remplacer tous les secrets de démonstration.
2. Démarrer Docker Desktop.
3. Lancer `docker compose up -d --build` pour Oracle et l’adaptateur local de preuve.
4. Ouvrir `http://localhost:8080`.

Pour activer le réseau Hyperledger Fabric complet :

```powershell
$env:BACKEND_PROFILES='oracle,fabric'
docker compose --profile fabric up -d --build
```

Le premier démarrage d’Oracle peut prendre plusieurs minutes. Attendre que `docker compose ps` indique `healthy` pour Oracle, les deux backends et le frontend. Le service `fabric-init` est un initialiseur ponctuel : son état normal après succès est `Exited (0)`.

Le compte administrateur initial est `admin@stockchain.tn`. Son mot de passe provient de `DEMO_ADMIN_PASSWORD` et doit obligatoirement être remplacé lors de la première connexion.

## Développement local

Le profil de développement utilise H2 et une preuve locale déterministe :

```powershell
cd backend
.\mvnw.cmd "-Dspring-boot.run.profiles=dev" spring-boot:run
```

Dans un second terminal :

```powershell
cd frontend
npm install
npm start
```

L’interface est alors disponible sur `http://localhost:4200` et redirige `/api` vers le backend sur le port `8081`.

Pour lancer la recette automatisée complète sur un poste équipé des prérequis :

```powershell
.\scripts\verify.ps1
```

Une fois le profil Docker complet démarré, le parcours métier et Fabric réel se vérifient avec :

```powershell
.\scripts\test-parcours-docker.ps1
```

Pour remplir une base neuve avec les sociétés, banques, investisseurs, actions et transactions françaises de présentation :

```powershell
docker compose run --rm --no-deps demo-data
```

## Documentation de référence

Le [guide d’installation facile](docs/INSTALLATION_FACILE.md) explique le partage et le démarrage pour un utilisateur non technique. Le guide principal [docs/GUIDE_FONCTIONNEL_ET_TESTS.md](docs/GUIDE_FONCTIONNEL_ET_TESTS.md) décrit toutes les fonctionnalités, les profils d’exécution, le scénario complet du jury et chaque vérification automatisée. Les décisions extraites des PDF et de la présentation sont conservées dans [docs/source-analysis.md](docs/source-analysis.md).
