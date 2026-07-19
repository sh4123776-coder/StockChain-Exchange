# Guide fonctionnel et procédure de test complète

Ce document est la référence de recette de StockChain Exchange. Il décrit le comportement attendu, le démarrage, les comptes, le scénario fonctionnel complet, les pannes simulées et les commandes de vérification.

## Architecture en une minute

- Angular et Nginx fournissent une interface française, responsive et accessible sur `http://localhost:8080`.
- Nginx répartit les appels vers deux backends Spring Boot sans exposer les jetons de rafraîchissement au code JavaScript.
- Oracle `23.26.1-slim` est la source transactionnelle de vérité et Flyway possède le schéma.
- La boîte d’envoi est créée dans la même transaction Oracle que l’achat, puis traitée après validation.
- Hyperledger Fabric 2.5 conserve uniquement une preuve pseudonymisée. Le contrat TypeScript fonctionne comme service externe et exige l’approbation de deux organisations sur trois.
- Le backend est séparé en modules `identity`, `admin`, `market`, `trading`, `ledger` et `audit` ; les contrôleurs ne contiennent pas la logique financière.

## 1. Fonctionnalités par acteur

### Administrateur

- Se connecter avec le compte initial et remplacer obligatoirement le mot de passe temporaire.
- Créer des sociétés et des banques avec un responsable et un mot de passe temporaire.
- Activer ou suspendre un participant.
- Créditer un compte avec des TND simulés.
- Consulter les participants, l’audit et les événements de preuve.
- Relancer manuellement une preuve en échec ou en lettre morte.

### Société

- Créer un ou plusieurs instruments avec symbole, quantité entière et prix de référence.
- Augmenter l’émission ou réduire uniquement la quantité primaire ni vendue ni réservée.
- Modifier le prix de référence.
- Publier et annuler une offre primaire réservée aux banques.
- Consulter les ventes et les produits reçus.

### Banque

- Consulter les offres primaires et secondaires accessibles.
- Acheter tout ou partie d’une offre sans dépasser son solde.
- Consulter espèces, positions, coût moyen et historique.
- Réserver des actions possédées dans une offre de revente.
- Annuler la quantité non exécutée d’une offre et libérer la réservation.

### Client

- S’inscrire librement avec un mot de passe personnel.
- Consulter le marché secondaire.
- Acheter des actions après financement de démonstration.
- Consulter quantité, quantité réservée, coût moyen pondéré et résultats.
- Revendre tout ou partie d’une position à une banque ou à un autre client.
- Ouvrir une transaction et vérifier sa preuve Fabric.

## 2. Règles métier importantes

- Les sociétés vendent le marché primaire uniquement aux banques.
- Les banques et clients ne peuvent vendre que leurs quantités libres ; aucune vente à découvert n’est autorisée.
- Aucun compte espèces ne peut devenir négatif.
- Une offre accepte des exécutions partielles et passe de `ouverte` à `partiellement exécutée`, puis `exécutée`.
- Une clé `Idempotency-Key` identique avec la même demande renvoie la transaction initiale. Une demande différente avec cette clé renvoie HTTP 409.
- Toutes les écritures espèces et titres sont immuables. Les instantanés de solde et de position sont mis à jour dans la même transaction.
- Une panne Fabric ne remet jamais en cause une transaction Oracle déjà validée.

## 3. Prérequis

- Docker Desktop avec moteur Linux actif.
- Java 21 pour une construction conforme au projet.
- Node.js 24.15 ou supérieur pour Angular 22.
- PowerShell 7 recommandé sous Windows.
- Au moins 8 Go de mémoire disponibles pour Oracle et Fabric.

Copier la configuration :

```powershell
Copy-Item .env.example .env
```

Modifier au minimum `DEMO_ADMIN_PASSWORD`, `DB_PASSWORD` et `ORACLE_PASSWORD`. Aucun secret réel ne doit être ajouté au dépôt.

## 4. Profils d’exécution

### Profil standard : Oracle avec preuve locale

```powershell
docker compose up -d --build
```

Ce profil démarre Oracle, deux répliques backend, Nginx/Angular et l’adaptateur de preuve local. Il est adapté à la recette fonctionnelle rapide.

### Profil complet : Oracle et Hyperledger Fabric

```powershell
$env:BACKEND_PROFILES='oracle,fabric'
docker compose --profile fabric up -d --build
```

Ce profil ajoute l’ordonnanceur, les pairs Banque/Société/Régulateur, le canal `stockchain`, le contrat `transaction-proof` exécuté comme service externe et la passerelle Fabric. La valeur de `BACKEND_PROFILES` doit être fournie à chaque recréation des backends, ou enregistrée dans le fichier `.env` pour la durée de la démonstration.

Le premier démarrage d’Oracle peut prendre plusieurs minutes. Ne pas interrompre l’initialisation tant que son état n’est pas `healthy`. `fabric-init` est volontairement ponctuel et doit finir avec le code `0`.

Contrôler l’état :

```powershell
docker compose ps
Invoke-RestMethod http://localhost:8080/actuator/health
Invoke-WebRequest http://localhost:8080/v3/api-docs
```

Le résultat de santé doit être `UP`. L’application est disponible sur `http://localhost:8080` et Swagger sur `http://localhost:8080/swagger-ui.html`.

## 5. Recette fonctionnelle complète

### Étape A — administration et sécurité

1. Se connecter avec `admin@stockchain.tn` et le mot de passe défini dans `.env`.
2. Vérifier que l’application impose le changement de mot de passe.
3. Créer une société « Carthage Industries » et deux banques.
4. Se connecter une première fois à chaque organisation et remplacer son mot de passe temporaire.
5. Créditer chaque banque de `50 000 TND`.

Résultats attendus : les comptes actifs apparaissent dans l’administration, les actions sont auditées et toute route métier appelée avant le changement du mot de passe renvoie `PASSWORD_CHANGE_REQUIRED`.

### Étape B — émission primaire

1. Se connecter comme société.
2. Créer l’instrument `CARTH`, quantité `1 000`, prix de référence `10 TND`.
3. Publier une offre primaire de `500` actions à `10 TND`.
4. Vérifier qu’un client ne voit pas cette offre et qu’une banque la voit.

Résultats attendus : `500` actions sont réservées dans le primaire et l’offre porte l’audience réservée aux banques.

### Étape C — achat bancaire atomique

1. Se connecter comme première banque.
2. Acheter `100` actions de l’offre primaire.
3. Contrôler un solde de `49 000 TND`, une position de `100 CARTH` avec coût moyen `10 TND`, une offre restante de `400`, puis une transaction et un événement de preuve.

Résultats attendus : le débit acheteur, le crédit vendeur, la quantité, l’offre, la transaction, l’audit et la boîte d’envoi changent ensemble.

### Étape D — revente au client

1. La banque publie une offre de `40 CARTH` à `12 TND`.
2. Créer un client depuis l’écran d’inscription.
3. Comme administrateur, créditer ce client de `5 000 TND`.
4. Le client achète `25` actions.
5. Modifier le prix de référence de `10` à `13 TND` depuis la société.

Résultats attendus : le client détient `25` actions au coût moyen de `12 TND` et son résultat non réalisé vaut `(13 − 12) × 25 = 25 TND`. La banque conserve le reliquat et enregistre son résultat réalisé.

### Étape E — preuve blockchain

1. Ouvrir l’historique du client.
2. Attendre l’état « Preuve confirmée ».
3. Cliquer sur « Vérifier ».

Résultats attendus : l’empreinte Oracle, l’identifiant de transaction Fabric et le résultat « Preuve valide » sont affichés. Aucune donnée personnelle ne figure dans la charge Fabric.

## 6. Tests de robustesse manuels

### Rollback d’un achat invalide

Noter le solde, les positions, la quantité restante et le nombre de transactions. Tenter un achat supérieur au solde ou à la quantité disponible. Relever à nouveau les mêmes valeurs.

Résultat attendu : la réponse est un conflit métier et toutes les valeurs restent strictement identiques ; aucun événement de preuve n’est créé.

### Idempotence

Envoyer deux fois la même exécution avec la même clé. La seconde réponse doit contenir l’identifiant de la première transaction. Réutiliser ensuite cette clé avec une autre quantité : la réponse doit être HTTP 409 avec `IDEMPOTENCY_KEY_REUSED`.

### Dernière action concurrente

Créer une offre avec une seule action puis lancer deux achats simultanés depuis deux banques. Une seule transaction doit réussir. La quantité totale attribuée vaut exactement un et les soldes restent cohérents.

Le test automatisé correspondant est `TradingConcurrencyIntegrationTests`.

### Panne Fabric et reprise

1. Arrêter les services Fabric.
2. Effectuer une transaction valide dans Oracle.
3. Constater l’état « Nouvel essai » dans l’administration.
4. Redémarrer Fabric.
5. Attendre l’état « Preuve confirmée ».

Résultat attendu : la transaction Oracle reste valide pendant toute la panne et une seule preuve est créée après reprise.

### Résilience d’un pair

Arrêter un seul pair Fabric et effectuer une nouvelle transaction. La politique d’approbation deux-sur-trois doit permettre la confirmation. Redémarrer ensuite le pair.

### Résilience d’une réplique API

Arrêter `backend-1`, actualiser plusieurs fois l’application et effectuer une lecture. Nginx retente les lectures sur `backend-2` avec un délai de connexion borné. Cette démonstration ne couvre pas une panne Oracle.

## 7. Vérifications automatisées

### Parcours réel dans Docker

Après le démarrage du profil complet, cette commande crée un jeu d’acteurs isolé et teste automatiquement le parcours principal sur Oracle et Fabric réels :

```powershell
.\scripts\test-parcours-docker.ps1
```

Elle contrôle la santé, le changement du mot de passe initial, la création et le financement des acteurs, l’émission, l’achat primaire, la revente au client, le portefeuille, le rollback, le rejeu idempotent, le conflit d’idempotence, deux achats concurrents de la dernière action et la vérification des preuves Fabric. Chaque exécution utilise un suffixe unique et peut donc être rejouée sur le même volume Oracle.

Si le mot de passe administrateur initial a déjà été remplacé par une autre valeur, le fournir explicitement :

```powershell
.\scripts\test-parcours-docker.ps1 `
  -MotDePasseAdminInitial '<mot-de-passe-actuel>' `
  -MotDePasseAdminFinal '<même-mot-de-passe-ou-nouvelle-valeur>'
```

### Tests de code et de construction

La commande suivante enchaîne les tests backend, frontend, Playwright, contrat Fabric et validation Compose :

```powershell
.\scripts\verify.ps1
```

Si Java 21 ou Node.js 24.15 n’est pas installé localement, le script exécute automatiquement les tests concernés dans les images officielles du projet. Dans ce cas, la plateforme Docker doit déjà répondre sur le port `8080` afin que Playwright teste l’application construite.

### Backend

```powershell
cd backend
.\mvnw.cmd test
```

Couverture actuelle : règles de coût moyen et d’émission, démarrage et migrations, flux REST complet, sécurité du mot de passe temporaire, idempotence, portefeuille, publication/vérification, concurrence sur la dernière action et séparation entre les entités métier et la couche web.

Sur un poste limité à Java 17, la validation locale peut utiliser `.\mvnw.cmd "-Djava.version=17" test` uniquement comme contrôle de compatibilité ; la CI construit officiellement avec Java 21.

### Frontend

```powershell
cd frontend
npm ci
npm test -- --watch=false --progress=false --isolate=false
npm run build -- --configuration production --progress=false
```

### Parcours Playwright

```powershell
cd frontend
npx playwright install chromium
npm run e2e
```

Les parcours couvrent l’inscription client, l’arrivée sur le tableau de bord et la présentation mobile de la connexion. Playwright démarre automatiquement le backend et le frontend s’ils ne sont pas déjà disponibles.

### Contrat Fabric

```powershell
cd blockchain/chaincode
npm ci
npm run build
npm test
```

Les tests vérifient la création, la lecture, l’idempotence, la comparaison d’empreinte et le rejet des champs privés.

### Configuration Docker

```powershell
docker compose --profile fabric config --quiet
```

Cette commande valide la fusion des fichiers Compose sans démarrer les conteneurs.

Pour revérifier que l’initialisation Fabric est idempotente :

```powershell
docker compose --profile fabric up --force-recreate fabric-init
```

Le conteneur doit finir avec le code `0`, y compris lorsque le canal et le contrat existent déjà.

### Charge de 100 acheteurs

Préparer une offre et cent jetons, puis lancer :

```powershell
k6 run -e BASE_URL=http://localhost:8080 -e OFFER_ID=<identifiant> -e ACCESS_TOKEN=<jeton> tests/k6/concurrent-buyers.js
```

Pour une isolation réelle des participants, fournir `TOKEN_1` à `TOKEN_100`. Le critère PFE est l’absence totale de survente et de corruption des soldes.

## 8. Remise à zéro et diagnostic

```powershell
docker compose logs -f backend-1 backend-2
docker compose down
```

La commande `down` conserve les volumes. Pour une suppression volontaire et irréversible des données de démonstration :

```powershell
docker compose down --volumes
```

Si Docker signale l’absence de `dockerDesktopLinuxEngine`, démarrer Docker Desktop puis attendre que le moteur Linux soit prêt.

## 9. Critères de validation finale

- Aucun découvert, aucune vente à découvert et aucune survente.
- Rollback Oracle complet sur chaque erreur injectée.
- Idempotence déterministe des achats et de la création de preuve.
- Accès refusé entre organisations et pour les comptes suspendus.
- Mot de passe temporaire bloquant jusqu’à son remplacement.
- Portefeuille et résultats cohérents après achat et vente.
- Preuve Fabric vérifiable et reprise automatique après panne.
- Deux répliques API et trois pairs déclarés dans Compose.
- Interface, messages métier et documentation disponibles en français.
