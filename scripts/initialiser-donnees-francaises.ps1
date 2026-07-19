#requires -Version 7.0

param(
  [string]$UrlBase = 'http://localhost:8080',
  [string]$CourrielAdmin = 'admin@stockchain.tn',
  [string]$MotDePasseAdminInitial = 'ChangeMe123!',
  [string]$MotDePasseAdminFinal = 'Admin-StockChain-2026!'
)

$ErrorActionPreference = 'Stop'

function Affirmer([bool]$Condition, [string]$Message) {
  if (-not $Condition) { throw "Échec de l'initialisation : $Message" }
}

function Envoyer-Requete {
  param(
    [Parameter(Mandatory)][string]$Methode,
    [Parameter(Mandatory)][string]$Chemin,
    [string]$Jeton,
    [object]$Corps,
    [string]$CleIdempotence
  )

  $entetes = @{}
  if ($Jeton) { $entetes.Authorization = "Bearer $Jeton" }
  if ($CleIdempotence) { $entetes['Idempotency-Key'] = $CleIdempotence }
  $parametres = @{
    Uri = "$UrlBase$Chemin"
    Method = $Methode
    Headers = $entetes
    SkipHttpErrorCheck = $true
  }
  if ($null -ne $Corps) {
    $parametres.ContentType = 'application/json'
    $parametres.Body = $Corps | ConvertTo-Json -Depth 8 -Compress
  }

  $reponse = Invoke-WebRequest @parametres
  $contenu = if ($reponse.Content -is [byte[]]) {
    [Text.Encoding]::UTF8.GetString($reponse.Content)
  } else {
    [string]$reponse.Content
  }
  $donnees = if ($contenu) { $contenu | ConvertFrom-Json } else { $null }
  [pscustomobject]@{ Statut = [int]$reponse.StatusCode; Donnees = $donnees }
}

function Exiger-Succes($Reponse, [string]$Operation) {
  Affirmer ($Reponse.Statut -ge 200 -and $Reponse.Statut -lt 300) "$Operation (HTTP $($Reponse.Statut))."
  $Reponse.Donnees
}

function Connecter-Et-Finaliser {
  param(
    [string]$Courriel,
    [string]$MotDePasseTemporaire,
    [string]$MotDePasseFinal
  )

  $session = Exiger-Succes (Envoyer-Requete POST '/api/v1/auth/login' -Corps @{
    email = $Courriel
    password = $MotDePasseTemporaire
  }) "Connexion de $Courriel"
  if ($session.user.passwordChangeRequired) {
    $session = Exiger-Succes (Envoyer-Requete POST '/api/v1/auth/change-password' -Jeton $session.accessToken -Corps @{
      currentPassword = $MotDePasseTemporaire
      newPassword = $MotDePasseFinal
    }) "Changement du mot de passe de $Courriel"
  }
  $session
}

function Creer-Organisation {
  param(
    [string]$JetonAdmin,
    [string]$Type,
    [string]$Nom,
    [string]$Code,
    [string]$Courriel,
    [string]$MotDePasseTemporaire
  )

  Exiger-Succes (Envoyer-Requete POST '/api/v1/admin/organizations' -Jeton $JetonAdmin -Corps @{
    type = $Type
    name = $Nom
    registrationCode = $Code
    email = $Courriel
    temporaryPassword = $MotDePasseTemporaire
  }) "Création de $Nom"
}

function Crediter-Participant {
  param([string]$JetonAdmin, [string]$ParticipantId, [decimal]$Montant)
  Exiger-Succes (Envoyer-Requete POST "/api/v1/admin/participants/$ParticipantId/funding" -Jeton $JetonAdmin -Corps @{
    amount = $Montant
  }) "Crédit du participant $ParticipantId" | Out-Null
}

function Crediter-Reglement {
  param([string]$JetonAdmin, [string]$BanqueId, [decimal]$Montant)
  Exiger-Succes (Envoyer-Requete POST "/api/v1/admin/banks/$BanqueId/settlement-funding" -Jeton $JetonAdmin -Corps @{
    amount = $Montant
  }) "Initialisation du règlement bancaire $BanqueId" | Out-Null
}

function Deposer-Par-La-Banque {
  param([string]$JetonClient, [string]$JetonBanque, [decimal]$Montant)
  $demande = Exiger-Succes (Envoyer-Requete POST '/api/v1/funding/requests' -Jeton $JetonClient -Corps @{
    type = 'DEPOSIT'; amount = $Montant
  }) 'Création de la demande de dépôt'
  Exiger-Succes (Envoyer-Requete POST "/api/v1/bank/funding-requests/$($demande.id)/approve" -Jeton $JetonBanque) 'Approbation bancaire du dépôt' | Out-Null
}

function Creer-Instrument {
  param([string]$Jeton, [string]$Symbole, [string]$Nom, [long]$Quantite, [decimal]$Prix)
  Exiger-Succes (Envoyer-Requete POST '/api/v1/company/instruments' -Jeton $Jeton -Corps @{
    symbol = $Symbole
    name = $Nom
    initialSupply = $Quantite
    referencePrice = $Prix
  }) "Création de l'action $Symbole"
}

function Creer-Offre {
  param([string]$Jeton, [string]$InstrumentId, [long]$Quantite, [decimal]$Prix)
  Exiger-Succes (Envoyer-Requete POST '/api/v1/offers' -Jeton $Jeton -Corps @{
    instrumentId = $InstrumentId
    quantity = $Quantite
    unitPrice = $Prix
  }) "Publication d'une offre"
}

function Acheter {
  param([string]$Jeton, [string]$OffreId, [long]$Quantite, [string]$Cle)
  Exiger-Succes (Envoyer-Requete POST "/api/v1/offers/$OffreId/executions" -Jeton $Jeton -CleIdempotence $Cle -Corps @{
    quantity = $Quantite
  }) "Achat de $Quantite actions"
}

function Attendre-Preuve {
  param([string]$Jeton, [string]$TransactionId)

  $dateLimite = (Get-Date).AddMinutes(3)
  do {
    $transaction = Envoyer-Requete GET "/api/v1/trades/$TransactionId" -Jeton $Jeton
    if ($transaction.Statut -eq 200 -and $transaction.Donnees.ledgerStatus -eq 'CONFIRMED') {
      $verification = Envoyer-Requete GET "/api/v1/ledger/trades/$TransactionId/verify" -Jeton $Jeton
      Affirmer ($verification.Statut -eq 200 -and $verification.Donnees.valid) "La preuve Fabric de $TransactionId doit être valide."
      return
    }
    Start-Sleep -Seconds 2
  } while ((Get-Date) -lt $dateLimite)
  throw "La preuve Fabric de $TransactionId n'a pas été confirmée dans le délai imparti."
}

Write-Host 'Connexion à la plateforme…'
$sante = Envoyer-Requete GET '/actuator/health'
Affirmer ($sante.Statut -eq 200 -and $sante.Donnees.status -eq 'UP') 'La plateforme doit être disponible.'

$connexionAdmin = Envoyer-Requete POST '/api/v1/auth/login' -Corps @{
  email = $CourrielAdmin
  password = $MotDePasseAdminInitial
}
if ($connexionAdmin.Statut -ne 200) {
  $connexionAdmin = Envoyer-Requete POST '/api/v1/auth/login' -Corps @{
    email = $CourrielAdmin
    password = $MotDePasseAdminFinal
  }
  $motDePasseAdminUtilise = $MotDePasseAdminFinal
} else {
  $motDePasseAdminUtilise = $MotDePasseAdminInitial
}
$admin = Exiger-Succes $connexionAdmin 'Connexion administrateur'
if ($admin.user.passwordChangeRequired) {
  $admin = Exiger-Succes (Envoyer-Requete POST '/api/v1/auth/change-password' -Jeton $admin.accessToken -Corps @{
    currentPassword = $motDePasseAdminUtilise
    newPassword = $MotDePasseAdminFinal
  }) 'Changement du mot de passe administrateur'
}
$jetonAdmin = $admin.accessToken

$participantsExistants = Exiger-Succes (Envoyer-Requete GET '/api/v1/admin/participants' -Jeton $jetonAdmin) 'Lecture des participants'
$nomsAttendus = @('Lumière Énergies SA', 'Hexagone Mobilités SA', 'Banque Seine Capital', 'Crédit Atlantique Français', 'Camille Moreau', 'Julien Lefèvre', 'Sofia Benali')
if (@($participantsExistants).Count -gt 1) {
  $nomsExistants = @($participantsExistants | ForEach-Object { $_.displayName })
  $scenarioDejaPresent = @($nomsAttendus | Where-Object { $_ -notin $nomsExistants }).Count -eq 0
  if ($scenarioDejaPresent) {
    $instrumentsExistants = Exiger-Succes (Envoyer-Requete GET '/api/v1/instruments' -Jeton $jetonAdmin) 'Lecture des instruments'
    $transactionsExistantes = Exiger-Succes (Envoyer-Requete GET '/api/v1/trades' -Jeton $jetonAdmin) 'Lecture des transactions'
    $preuvesExistantes = Exiger-Succes (Envoyer-Requete GET '/api/v1/admin/outbox' -Jeton $jetonAdmin) 'Lecture des preuves'
    $symbolesExistants = @($instrumentsExistants | ForEach-Object { $_.symbol })
    $symbolesAttendus = @('LUMEN', 'SOLFR', 'HEXMO')
    $preuvesConfirmees = @($preuvesExistantes | Where-Object { $_.status -eq 'CONFIRMED' })
    $scenarioComplet = @($symbolesAttendus | Where-Object { $_ -notin $symbolesExistants }).Count -eq 0 `
      -and @($transactionsExistantes).Count -eq 8 `
      -and @($preuvesExistantes).Count -eq 8 `
      -and $preuvesConfirmees.Count -eq 8
    if ($scenarioComplet) {
      Write-Host 'Le scénario français est déjà présent : aucune donnée dupliquée.' -ForegroundColor Green
      exit 0
    }
    throw 'Le scénario français est partiellement chargé. Réinitialisez uniquement les volumes StockChain avant de le relancer.'
  }
  throw "La base contient un autre scénario. Réinitialisez uniquement les volumes StockChain avant de charger ces données."
}

$motDePasseTemporaire = 'Bienvenue-StockChain-2026!'
$comptes = [ordered]@{
  Lumiere = @{ Courriel = 'direction@lumiere-energies.fr'; MotDePasse = 'Lumiere-StockChain-2026!' }
  Hexagone = @{ Courriel = 'finance@hexagone-mobilites.fr'; MotDePasse = 'Hexagone-StockChain-2026!' }
  Seine = @{ Courriel = 'marches@banque-seine-capital.fr'; MotDePasse = 'Seine-Capital-2026!' }
  Atlantique = @{ Courriel = 'investissement@credit-atlantique.fr'; MotDePasse = 'Credit-Atlantique-2026!' }
  Camille = @{ Courriel = 'camille.moreau@stockchain.fr'; MotDePasse = 'Camille-Moreau-2026!' }
  Julien = @{ Courriel = 'julien.lefevre@stockchain.fr'; MotDePasse = 'Julien-Lefevre-2026!' }
  Sofia = @{ Courriel = 'sofia.benali@stockchain.fr'; MotDePasse = 'Sofia-Benali-2026!' }
}

Write-Host 'Création des sociétés et des banques…'
$lumiere = Creer-Organisation $jetonAdmin COMPANY 'Lumière Énergies SA' 'FR-LUMIERE-2026' $comptes.Lumiere.Courriel $motDePasseTemporaire
$hexagone = Creer-Organisation $jetonAdmin COMPANY 'Hexagone Mobilités SA' 'FR-HEXAGONE-2026' $comptes.Hexagone.Courriel $motDePasseTemporaire
$seine = Creer-Organisation $jetonAdmin BANK 'Banque Seine Capital' 'FR-BSC-2026' $comptes.Seine.Courriel $motDePasseTemporaire
$atlantique = Creer-Organisation $jetonAdmin BANK 'Crédit Atlantique Français' 'FR-CAF-2026' $comptes.Atlantique.Courriel $motDePasseTemporaire

Write-Host 'Inscription des investisseurs particuliers…'
$camille = Exiger-Succes (Envoyer-Requete POST '/api/v1/auth/register' -Corps @{
  name = 'Camille Moreau'; email = $comptes.Camille.Courriel; password = $comptes.Camille.MotDePasse; bankId = $seine.id
}) 'Inscription de Camille Moreau'
$julien = Exiger-Succes (Envoyer-Requete POST '/api/v1/auth/register' -Corps @{
  name = 'Julien Lefèvre'; email = $comptes.Julien.Courriel; password = $comptes.Julien.MotDePasse; bankId = $seine.id
}) 'Inscription de Julien Lefèvre'
$sofia = Exiger-Succes (Envoyer-Requete POST '/api/v1/auth/register' -Corps @{
  name = 'Sofia Benali'; email = $comptes.Sofia.Courriel; password = $comptes.Sofia.MotDePasse; bankId = $atlantique.id
}) 'Inscription de Sofia Benali'

Crediter-Participant $jetonAdmin $seine.id 1500000
Crediter-Participant $jetonAdmin $atlantique.id 1500000
Crediter-Reglement $jetonAdmin $seine.id 150000
Crediter-Reglement $jetonAdmin $atlantique.id 100000

$sessionLumiere = Connecter-Et-Finaliser $comptes.Lumiere.Courriel $motDePasseTemporaire $comptes.Lumiere.MotDePasse
$sessionHexagone = Connecter-Et-Finaliser $comptes.Hexagone.Courriel $motDePasseTemporaire $comptes.Hexagone.MotDePasse
$sessionSeine = Connecter-Et-Finaliser $comptes.Seine.Courriel $motDePasseTemporaire $comptes.Seine.MotDePasse
$sessionAtlantique = Connecter-Et-Finaliser $comptes.Atlantique.Courriel $motDePasseTemporaire $comptes.Atlantique.MotDePasse

Write-Host 'Traitement des dépôts par les banques conservatrices…'
Deposer-Par-La-Banque $camille.accessToken $sessionSeine.accessToken 50000
Deposer-Par-La-Banque $julien.accessToken $sessionSeine.accessToken 50000
Deposer-Par-La-Banque $sofia.accessToken $sessionAtlantique.accessToken 50000

Write-Host 'Émission des actions françaises…'
$lumen = Creer-Instrument $sessionLumiere.accessToken LUMEN 'Lumière Énergies' 100000 42.50
$solfr = Creer-Instrument $sessionLumiere.accessToken SOLFR 'Solaire de France' 60000 28.75
$hexmo = Creer-Instrument $sessionHexagone.accessToken HEXMO 'Hexagone Mobilités' 80000 35.20

$offreLumen = Creer-Offre $sessionLumiere.accessToken $lumen.id 25000 42.50
$offreSolfr = Creer-Offre $sessionLumiere.accessToken $solfr.id 15000 28.75
$offreHexmo = Creer-Offre $sessionHexagone.accessToken $hexmo.id 20000 35.20

Write-Host 'Constitution des portefeuilles bancaires…'
$transactions = @()
$transactions += Acheter $sessionSeine.accessToken $offreLumen.id 5000 'seine-lumen-primaire'
$transactions += Acheter $sessionSeine.accessToken $offreSolfr.id 3000 'seine-solfr-primaire'
$transactions += Acheter $sessionSeine.accessToken $offreHexmo.id 2000 'seine-hexmo-primaire'
$transactions += Acheter $sessionAtlantique.accessToken $offreLumen.id 4000 'atlantique-lumen-primaire'
$transactions += Acheter $sessionAtlantique.accessToken $offreHexmo.id 4500 'atlantique-hexmo-primaire'

Write-Host 'Création du marché secondaire…'
$reventeLumen = Creer-Offre $sessionSeine.accessToken $lumen.id 1000 44.20
$reventeSolfr = Creer-Offre $sessionSeine.accessToken $solfr.id 500 30.10
$reventeHexmo = Creer-Offre $sessionAtlantique.accessToken $hexmo.id 1200 36.80
$transactions += Acheter $camille.accessToken $reventeLumen.id 120 'camille-lumen-secondaire'
$transactions += Acheter $sofia.accessToken $reventeSolfr.id 80 'sofia-solfr-secondaire'
$transactions += Acheter $julien.accessToken $reventeHexmo.id 150 'julien-hexmo-secondaire'

Exiger-Succes (Envoyer-Requete PATCH "/api/v1/company/instruments/$($lumen.id)/price" -Jeton $sessionLumiere.accessToken -Corps @{ price = 46.10 }) 'Actualisation de LUMEN' | Out-Null
Exiger-Succes (Envoyer-Requete PATCH "/api/v1/company/instruments/$($solfr.id)/price" -Jeton $sessionLumiere.accessToken -Corps @{ price = 31.40 }) 'Actualisation de SOLFR' | Out-Null
Exiger-Succes (Envoyer-Requete PATCH "/api/v1/company/instruments/$($hexmo.id)/price" -Jeton $sessionHexagone.accessToken -Corps @{ price = 38.25 }) 'Actualisation de HEXMO' | Out-Null

Write-Host 'Vérification des preuves Fabric…'
foreach ($transaction in $transactions) {
  Attendre-Preuve $jetonAdmin $transaction.id
}

$portefeuilleCamille = Exiger-Succes (Envoyer-Requete GET '/api/v1/portfolio' -Jeton $camille.accessToken) 'Portefeuille de Camille Moreau'
$portefeuilleJulien = Exiger-Succes (Envoyer-Requete GET '/api/v1/portfolio' -Jeton $julien.accessToken) 'Portefeuille de Julien Lefèvre'
$portefeuilleSofia = Exiger-Succes (Envoyer-Requete GET '/api/v1/portfolio' -Jeton $sofia.accessToken) 'Portefeuille de Sofia Benali'
Affirmer (@($portefeuilleCamille.positions).Count -eq 1 -and [decimal]$portefeuilleCamille.cashBalance -eq 44696) 'Le portefeuille de Camille est incohérent.'
Affirmer (@($portefeuilleJulien.positions).Count -eq 1 -and [decimal]$portefeuilleJulien.cashBalance -eq 44480) 'Le portefeuille de Julien est incohérent.'
Affirmer (@($portefeuilleSofia.positions).Count -eq 1 -and [decimal]$portefeuilleSofia.cashBalance -eq 47592) 'Le portefeuille de Sofia est incohérent.'

Write-Host ''
Write-Host 'Le scénario français réaliste est prêt.' -ForegroundColor Green
Write-Host "Sociétés : $($lumiere.displayName), $($hexagone.displayName)"
Write-Host "Banques : $($seine.displayName), $($atlantique.displayName)"
Write-Host 'Actions : LUMEN, SOLFR, HEXMO'
Write-Host "Transactions Fabric confirmées : $($transactions.Count)"
Write-Host "Mot de passe administrateur : $MotDePasseAdminFinal"
