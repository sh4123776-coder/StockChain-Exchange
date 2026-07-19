# Architecture technique

## Périmètre

StockChain est une place de marché à prix fixe. Les banques y jouent les rôles de courtier, conservateur et négociateur pour compte propre. Ce n’est pas un carnet d’ordres continu et aucun paiement externe, flux de marché ou contrôle KYC/AML n’est intégré.

```mermaid
flowchart LR
  Navigateur["Angular 22 / Nginx"] --> Proxy["Proxy API même origine"]
  Proxy --> B1["Spring Boot — réplique 1"]
  Proxy --> B2["Spring Boot — réplique 2"]
  B1 --> Oracle["Oracle FREEPDB1"]
  B2 --> Oracle
  Oracle --> Outbox["Boîte d’envoi transactionnelle"]
  Outbox --> Gateway["Passerelle Fabric"]
  Gateway --> Banque["Pair Banque"]
  Gateway --> Societe["Pair Société"]
  Gateway --> Regulateur["Pair Régulateur"]
```

Oracle est l’autorité opérationnelle. La transaction, les journaux, le remplissage de l’offre, l’audit et l’événement de publication sont validés dans une seule transaction locale. La soumission Fabric intervient après le commit. Une panne Fabric place donc la preuve en réessai sans annuler ni perdre la transaction Oracle.

Le contrat TypeScript s’exécute comme service externe Fabric (`chaincode-as-a-service`). Son paquet de connexion déterministe est installé et approuvé par les trois organisations, puis la politique d’approbation exige deux signatures sur trois. Ce mode évite de dépendre du constructeur Docker historique des pairs et reste compatible avec les versions récentes de Docker Desktop.

## Modules du backend

- `identity` : comptes, participants, JWT RS256, rotation des sessions et acteur courant.
- `admin` : création des sociétés et banques, statuts, financement simulé et audit.
- `funding` : rattachement bancaire, comptes clients, fonds cantonnés, règlement, dépôts, retraits et transferts de conservation.
- `market` : instruments, émission, inventaire primaire, positions et offres à prix fixe.
- `trading` : verrouillage pessimiste, journaux immuables, idempotence, portefeuille et résultat.
- `ledger` : charge canonique, publication asynchrone, ancrage Fabric et rapprochement.
- `audit` : trace immuable des actions privilégiées et financières.

Les contrôleurs HTTP ne portent que la validation d’entrée et l’autorisation de rôle. Les règles métier et les transactions résident dans les services de module ; les dépôts JPA restent internes à leur domaine. Les tests d’architecture empêchent les entités métier de dépendre de la couche web.

Deux répliques API démontrent la continuité applicative. Les trois pairs Fabric démontrent la réplication du registre. Oracle Free demeure une instance unique : le projet ne revendique donc pas une haute disponibilité complète de la base.

## Invariants d’une transaction

1. L’offre est verrouillée avant de revérifier la quantité disponible.
2. Les comptes espèces sont verrouillés dans l’ordre stable des identifiants pour éviter les interblocages.
3. L’instrument et les positions concernées sont verrouillés avant tout mouvement.
4. Les mouvements espèces et titres produisent des écritures immuables ; les soldes instantanés sont mis à jour dans la même transaction.
5. La clé d’idempotence est unique par acheteur. Une répétition identique renvoie la transaction initiale ; une répétition modifiée renvoie HTTP 409.
6. Une offre primaire est réservée aux banques. Une revente ne peut jamais dépasser la position libre du vendeur.
7. Les montants utilisent `BigDecimal` / `NUMBER(19,4)` et les quantités sont entières.

## Séparation comptable des liquidités

```mermaid
flowchart LR
  Reglement["Compte de règlement bancaire"] -->|"dépôt approuvé"| Cantonnement["Fonds clients cantonnés"]
  Cantonnement --> Client["Compte espèces du client"]
  Client -->|"achat"| Marche["Règlement de la transaction"]
  Propre["Compte propriétaire de la banque"] -->|"opérations propres uniquement"| Marche
```

- `cash_account` reste le compte propriétaire des banques et sociétés.
- `client_cash_account` porte le solde disponible de chaque investisseur.
- `bank_client_money_account` suit le total des fonds clients séparés par banque.
- `settlement_account` représente le règlement externe utilisé par les dépôts et retraits.
- `funding_entry` conserve le journal immuable de chaque mouvement.

Les transactions impliquant un client utilisent automatiquement son compte client. Le fonds cantonné baisse lorsqu’un client achète à une banque, augmente lorsqu’une banque achète à un client et reste stable pour une transaction entre deux clients de la même banque.

## Confidentialité sur la blockchain

Le contrat conserve uniquement des références pseudonymisées, la quantité, le prix, la devise, les empreintes, la signature, l’identifiant Fabric, l’horodatage et l’organisation soumettrice. Aucun nom, courriel, mot de passe, solde ou journal de portefeuille n’est inscrit sur la chaîne.
