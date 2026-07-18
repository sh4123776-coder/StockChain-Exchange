# Socle technologique

Versions vérifiées le 18 juillet 2026 avant l’implémentation.

## Frontend

- Angular et Angular CLI 22.0.7.
- Node.js 24.15 ou supérieur, conformément à la matrice de compatibilité Angular 22.
- Sources : https://angular.dev/reference/versions et https://angular.dev/reference/releases

## Backend

- Spring Boot 4.1.0, Java 21 et wrapper Maven.
- Spring MVC, Security, Data JPA, Bean Validation, Flyway, Actuator et serveur de ressources OAuth2/JWT.
- Sources : https://spring.io/projects/spring-boot/ et https://start.spring.io/metadata/client

## Base de données

- Oracle AI Database 26ai Free, service `FREEPDB1`.
- H2 est réservé au développement rapide et aux tests ; Oracle reste la source de vérité du déploiement.
- Source : https://docs.oracle.com/en/database/oracle/oracle-database/26/xeinl/connecting-oracle-database-free.html

## Registre distribué

- Hyperledger Fabric 2.5 LTS avec Fabric Gateway.
- Trois organisations de pairs — Banque, Société et Régulateur — plus une organisation d’ordonnancement.
- Source : https://hyperledger-fabric.readthedocs.io/en/release-2.5/whatsnew.html

## Frontière de cohérence

Oracle et Fabric ne partagent pas de transaction ACID distribuée. L’application valide la transaction et l’événement de publication dans Oracle, puis envoie une preuve canonique à Fabric avec idempotence, reprise et rapprochement.
