# Démonstration devant le jury

Le scénario détaillé, les résultats attendus et les tests de panne se trouvent dans [GUIDE_FONCTIONNEL_ET_TESTS.md](GUIDE_FONCTIONNEL_ET_TESTS.md).

## Démarrage

```powershell
Copy-Item .env.example .env
docker compose --profile fabric up -d --build
docker compose ps
```

Ouvrir l’application sur `http://localhost:8080`, Swagger UI sur `http://localhost:8080/swagger-ui.html` et la santé globale sur `http://localhost:8080/actuator/health`.

## Scénario synthétique

Pour charger le scénario français complet sur une base vide :

```powershell
docker compose --profile fabric --profile demo-data run --rm demo-data
```

Le scénario contient :

- les sociétés **Lumière Énergies SA** et **Hexagone Mobilités SA** ;
- les banques **Banque Seine Capital** et **Crédit Atlantique Français** ;
- les investisseurs **Camille Moreau**, **Julien Lefèvre** et **Sofia Benali** ;
- les actions **LUMEN**, **SOLFR** et **HEXMO** ;
- huit transactions réelles dans Oracle avec des preuves Fabric confirmées.

Les identifiants complets sont documentés dans le [guide d’installation facile](INSTALLATION_FACILE.md).

## Consulter les mécanismes techniques dans l’interface

Après connexion, ouvrir la rubrique **Fonctionnement** dans le menu principal. Cette page présente :

- le chemin visuel d’une transaction entre Angular, Spring, Oracle, la boîte d’envoi et Fabric ;
- les quatre couches de sécurité : identité, autorisations, intégrité financière et preuve distribuée ;
- le détail des sept étapes exécutées après un achat ;
- la séparation entre les données Oracle et la preuve pseudonymisée inscrite sur Fabric ;
- la signification des états d’ancrage et le principe de reprise après panne ;
- le fonctionnement de trois organisations Fabric conteneurisées sur un seul hôte.

Les écrans **Vue générale**, **Marché**, **Portefeuille**, **Transactions**, **Financement** et **Administration** contiennent également un encart **En arrière-plan · Mécanismes techniques**. L’ouverture de cet encart affiche uniquement l’explication liée à l’action en cours, sans interrompre le parcours métier.

Chaque page contient aussi un **Guide des fonctionnalités** ouvert par défaut. Pour chaque bouton ou calcul, il précise :

- l’objectif de l’action ;
- le traitement effectué par Angular, Spring, Oracle ou Fabric ;
- le résultat attendu dans l’interface ;
- la présence d’une confirmation avant toute opération qui modifie des données ou lance une vérification.

Les résultats sont affichés dans le panneau **Suivi des actions**. Chaque succès ou échec possède sa propre carte, son heure et son détail technique. Les cartes ne disparaissent jamais automatiquement : utiliser la croix pour fermer un résultat, ou **Tout fermer** pour vider manuellement le panneau.

1. L’administrateur change son mot de passe, crée une société et deux banques, puis initialise séparément leurs liquidités propriétaires et comptes de règlement.
2. La société crée un instrument, émet des actions et publie une offre primaire réservée aux banques.
3. Une banque achète une partie des actions et publie une offre de revente.
4. Un client s’inscrit en choisissant une banque, demande un dépôt et attend l’approbation de son courtier/conservateur.
5. La banque approuve le dépôt ; le compte de règlement diminue, tandis que le compte client et le cantonnement augmentent sans toucher au compte propriétaire.
6. Le client achète une quantité partielle et le portefeuille affiche le coût moyen et les résultats réalisé et non réalisé.
7. Une répétition idempotente renvoie la transaction initiale ; une quantité différente avec la même clé renvoie un conflit.
8. Un achat invalide prouve le rollback complet.
9. Deux acheteurs tentent simultanément d’acquérir la dernière action : une seule attribution réussit.
10. La preuve Fabric est ouverte puis vérifiée contre l’empreinte Oracle.
11. Une panne Fabric produit un état de réessai, puis une confirmation automatique après redémarrage sans doublon.

`docker compose down` conserve les volumes. `docker compose down --volumes` efface définitivement les données de démonstration et ne doit être utilisé que pour une remise à zéro volontaire.
