# Installer StockChain facilement

Ce guide permet de lancer StockChain sans connaître Java, Angular, Oracle ou Hyperledger Fabric. Tout est installé automatiquement dans Docker.

## Avant de commencer

Il faut :

- un ordinateur Windows 10/11 ou macOS récent ;
- au moins 8 Go de mémoire vive, idéalement 16 Go ;
- environ 25 Go d’espace disque libre ;
- une connexion Internet pour le premier démarrage.

## 1. Installer Docker Desktop

Télécharger et installer Docker Desktop depuis la documentation officielle :

- [installation sur Windows](https://docs.docker.com/desktop/setup/install/windows-install/) ;
- [installation sur macOS](https://docs.docker.com/desktop/setup/install/mac-install/).

Sur Windows, conserver l’option recommandée **WSL 2**. Démarrer ensuite Docker Desktop et attendre que le message **Docker Desktop is running** apparaisse.

Il n’est pas nécessaire d’installer Java, Node.js, Oracle ou Fabric séparément.

## 2. Récupérer le projet

Si le projet est partagé par un lien GitHub, ouvrir le lien puis cliquer sur **Code** et **Download ZIP**. Il n’est pas nécessaire d’installer Git.

Ensuite :

1. extraire entièrement le ZIP dans un dossier, par exemple `Documents\StockChain` ;
2. ouvrir le dossier extrait ;
3. sous Windows, faire un clic droit dans le dossier puis choisir **Ouvrir dans le Terminal** ;
4. sous macOS, ouvrir Terminal puis faire glisser le dossier dans la fenêtre après avoir écrit `cd `.

Toutes les commandes suivantes doivent être lancées depuis le dossier qui contient `compose.yaml`.

## 3. Créer la configuration personnelle

### Sous Windows

Copier cette commande dans PowerShell :

```powershell
Copy-Item .env.example .env
notepad .env
```

### Sous macOS

Copier ces commandes dans Terminal :

```bash
cp .env.example .env
open -e .env
```

Dans le fichier qui s’ouvre, modifier au minimum ces cinq lignes :

```text
DEMO_ADMIN_PASSWORD=ChoisirUnMotDePasseAdmin2026!
DEMO_ADMIN_FINAL_PASSWORD=ChoisirLeMotDePasseAdminFinal2026!
DB_PASSWORD=ChoisirUnMotDePasseBase2026!
ORACLE_PASSWORD=ChoisirUnMotDePasseOracle2026!
BACKEND_PROFILES=oracle,fabric
```

Enregistrer puis fermer le fichier. Ne jamais envoyer le fichier `.env` à une autre personne : chacun doit créer le sien.

## 4. Démarrer StockChain

Dans le terminal, lancer :

```text
docker compose --profile fabric up -d --build
```

Le premier démarrage peut durer de 10 à 20 minutes. Docker télécharge et prépare tous les composants ; laisser le terminal ouvert jusqu’à la fin de la commande.

Vérifier ensuite l’état avec :

```text
docker compose --profile fabric ps -a
```

Oracle, `backend-1`, `backend-2` et `frontend` doivent afficher `healthy`. Les services `jwt-keygen`, `fabric-bootstrap`, `chaincode-build` et `fabric-init` peuvent afficher `Exited (0)` : c’est normal, car ce sont des étapes de préparation ponctuelles.

## 5. Charger le scénario français

Cette commande ajoute automatiquement deux sociétés, deux banques, trois investisseurs, trois actions, des offres et des transactions avec des preuves Fabric :

```text
docker compose run --rm --no-deps demo-data
```

Le chargement est terminé lorsque le message **Le scénario français réaliste est prêt** apparaît. La commande peut être relancée sans créer de doublons.

## 6. Ouvrir et utiliser la plateforme

Ouvrir [http://localhost:8080](http://localhost:8080) dans Chrome, Edge, Firefox ou Safari.

Connexion administrateur :

- adresse e-mail : `admin@stockchain.tn` ;
- mot de passe : la valeur choisie pour `DEMO_ADMIN_FINAL_PASSWORD` dans `.env`.

Le script de chargement remplace automatiquement le mot de passe initial par ce mot de passe final.

Des comptes prêts à l’emploi sont également disponibles :

| Rôle | Adresse e-mail | Mot de passe |
|---|---|---|
| Société | `direction@lumiere-energies.fr` | `Lumiere-StockChain-2026!` |
| Société | `finance@hexagone-mobilites.fr` | `Hexagone-StockChain-2026!` |
| Banque | `marches@banque-seine-capital.fr` | `Seine-Capital-2026!` |
| Banque | `investissement@credit-atlantique.fr` | `Credit-Atlantique-2026!` |
| Client | `camille.moreau@stockchain.fr` | `Camille-Moreau-2026!` |
| Client | `julien.lefevre@stockchain.fr` | `Julien-Lefevre-2026!` |
| Client | `sofia.benali@stockchain.fr` | `Sofia-Benali-2026!` |

Le parcours le plus simple est ensuite :

1. l’administrateur crée une société et une banque, puis crédite la banque ;
2. la société crée une action et publie une offre ;
3. la banque achète les actions et publie une offre de revente ;
4. un client s’inscrit, reçoit un crédit de démonstration et achète l’offre ;
5. la transaction affiche ensuite sa preuve Fabric vérifiable.

## Arrêter ou redémarrer

Pour arrêter temporairement la plateforme sans perdre les données :

```text
docker compose --profile fabric stop
```

Pour la redémarrer plus tard :

```text
docker compose --profile fabric up -d
```

Ne pas ajouter `--volumes` à une commande d’arrêt : cette option supprimerait les données enregistrées.

## Si la page ne s’ouvre pas

1. Vérifier que Docker Desktop est démarré.
2. Attendre encore quelques minutes : Oracle est souvent le dernier service prêt.
3. Relancer la commande `docker compose --profile fabric ps -a`.
4. Redémarrer proprement avec :

```text
docker compose --profile fabric down
docker compose --profile fabric up -d --build
```

Cette opération conserve les données. Si le problème continue, envoyer à la personne qui maintient le projet le résultat de :

```text
docker compose --profile fabric ps -a
docker compose logs --tail 100 backend-1 backend-2 frontend oracle
```

## Vérification automatique facultative

Sous Windows, la commande suivante teste automatiquement le parcours métier complet :

```powershell
.\scripts\test-parcours-docker.ps1
```

Le test est réussi lorsque le message **Tous les contrôles fonctionnels Docker ont réussi** apparaît.
