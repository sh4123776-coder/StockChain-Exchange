#requires -Version 7.0

param(
  [string]$UrlBase = 'http://localhost:8080',
  [string]$CourrielAdmin = 'admin@stockchain.tn',
  [string]$MotDePasseAdminInitial = 'ChangeMe123!',
  [string]$MotDePasseAdminFinal = 'Admin-StockChain-2026!'
)

$ErrorActionPreference = 'Stop'

function Affirmer([bool]$Condition, [string]$Message) {
  if (-not $Condition) { throw "Échec de validation : $Message" }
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

function Connecter-Et-Changer-MotDePasse {
  param(
    [string]$Courriel,
    [string]$MotDePasseActuel,
    [string]$NouveauMotDePasse
  )

  $connexion = Envoyer-Requete POST '/api/v1/auth/login' -Corps @{
    email = $Courriel
    password = $MotDePasseActuel
  }
  $session = Exiger-Succes $connexion "Connexion de $Courriel"
  if ($session.user.passwordChangeRequired) {
    $changement = Envoyer-Requete POST '/api/v1/auth/change-password' -Jeton $session.accessToken -Corps @{
      currentPassword = $MotDePasseActuel
      newPassword = $NouveauMotDePasse
    }
    $session = Exiger-Succes $changement "Changement du mot de passe de $Courriel"
  }
  $session
}

function Attendre-Preuve {
  param([string]$Jeton, [string]$TransactionId)

  $dateLimite = (Get-Date).AddMinutes(2)
  do {
    $transaction = Envoyer-Requete GET "/api/v1/trades/$TransactionId" -Jeton $Jeton
    if ($transaction.Statut -eq 200 -and $transaction.Donnees.ledgerStatus -eq 'CONFIRMED') {
      $verification = Envoyer-Requete GET "/api/v1/ledger/trades/$TransactionId/verify" -Jeton $Jeton
      Affirmer ($verification.Statut -eq 200 -and $verification.Donnees.valid) "La preuve Fabric de $TransactionId doit être valide."
      return $verification.Donnees
    }
    Start-Sleep -Seconds 2
  } while ((Get-Date) -lt $dateLimite)
  throw "La preuve Fabric de $TransactionId n'a pas été confirmée dans le délai imparti."
}

Write-Host 'Vérification de la disponibilité de la plateforme…'
$sante = Envoyer-Requete GET '/actuator/health'
Affirmer ($sante.Statut -eq 200 -and $sante.Donnees.status -eq 'UP') 'La plateforme doit être disponible.'

# Le second mot de passe permet de rejouer le script sur une base déjà initialisée.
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
  $changementAdmin = Envoyer-Requete POST '/api/v1/auth/change-password' -Jeton $admin.accessToken -Corps @{
    currentPassword = $motDePasseAdminUtilise
    newPassword = $MotDePasseAdminFinal
  }
  $admin = Exiger-Succes $changementAdmin 'Changement du mot de passe administrateur initial'
}
$jetonAdmin = $admin.accessToken

$suffixe = Get-Date -Format 'MMddHHmmss'
$suffixeCourt = $suffixe.Substring($suffixe.Length - 6)
$motDePasseSocieteTemporaire = 'Societe-Temp-2026!'
$motDePasseSociete = 'Societe-StockChain-2026!'
$motDePasseBanqueTemporaire = 'Banque-Temp-2026!'
$motDePasseBanque1 = 'Banque1-StockChain-2026!'
$motDePasseBanque2 = 'Banque2-StockChain-2026!'
$motDePasseClient = 'Client-StockChain-2026!'

Write-Host 'Création des participants de démonstration…'
$societe = Exiger-Succes (Envoyer-Requete POST '/api/v1/admin/organizations' -Jeton $jetonAdmin -Corps @{
  type = 'COMPANY'; name = 'Ateliers Valmont SA'; registrationCode = "VALMONT-$suffixe"
  email = "finance.valmont.$suffixe@stockchain.fr"; temporaryPassword = $motDePasseSocieteTemporaire
}) 'Création de la société'
$banque1 = Exiger-Succes (Envoyer-Requete POST '/api/v1/admin/organizations' -Jeton $jetonAdmin -Corps @{
  type = 'BANK'; name = 'Banque des Rives'; registrationCode = "RIVES-$suffixe"
  email = "marches.rives.$suffixe@stockchain.fr"; temporaryPassword = $motDePasseBanqueTemporaire
}) 'Création de la première banque'
$banque2 = Exiger-Succes (Envoyer-Requete POST '/api/v1/admin/organizations' -Jeton $jetonAdmin -Corps @{
  type = 'BANK'; name = 'Crédit Montparnasse'; registrationCode = "MONTPARNASSE-$suffixe"
  email = "investissement.montparnasse.$suffixe@stockchain.fr"; temporaryPassword = $motDePasseBanqueTemporaire
}) 'Création de la seconde banque'

$client = Exiger-Succes (Envoyer-Requete POST '/api/v1/auth/register' -Corps @{
  name = 'Élodie Martin'; email = "elodie.martin.$suffixe@stockchain.fr"; password = $motDePasseClient; bankId = $banque1.id
}) 'Inscription du client'

foreach ($participant in @($banque1, $banque2)) {
  Exiger-Succes (Envoyer-Requete POST "/api/v1/admin/participants/$($participant.id)/funding" -Jeton $jetonAdmin -Corps @{ amount = 10000 }) 'Alimentation bancaire' | Out-Null
  Exiger-Succes (Envoyer-Requete POST "/api/v1/admin/banks/$($participant.id)/settlement-funding" -Jeton $jetonAdmin -Corps @{ amount = 10000 }) 'Initialisation du règlement bancaire' | Out-Null
}

$sessionSociete = Connecter-Et-Changer-MotDePasse "finance.valmont.$suffixe@stockchain.fr" $motDePasseSocieteTemporaire $motDePasseSociete
$sessionBanque1 = Connecter-Et-Changer-MotDePasse "marches.rives.$suffixe@stockchain.fr" $motDePasseBanqueTemporaire $motDePasseBanque1
$sessionBanque2 = Connecter-Et-Changer-MotDePasse "investissement.montparnasse.$suffixe@stockchain.fr" $motDePasseBanqueTemporaire $motDePasseBanque2

$demandeDepot = Exiger-Succes (Envoyer-Requete POST '/api/v1/funding/requests' -Jeton $client.accessToken -Corps @{
  type = 'DEPOSIT'; amount = 5000
}) 'Demande de dépôt du client'
Exiger-Succes (Envoyer-Requete POST "/api/v1/bank/funding-requests/$($demandeDepot.id)/approve" -Jeton $sessionBanque1.accessToken) 'Approbation du dépôt par la banque conservatrice' | Out-Null

Write-Host 'Émission des actions et achat primaire…'
$instrument = Exiger-Succes (Envoyer-Requete POST '/api/v1/company/instruments' -Jeton $sessionSociete.accessToken -Corps @{
  symbol = "VAL$suffixeCourt"; name = 'Ateliers Valmont'; initialSupply = 100; referencePrice = 20
}) "Création de l’instrument"
$offrePrimaire = Exiger-Succes (Envoyer-Requete POST '/api/v1/offers' -Jeton $sessionSociete.accessToken -Corps @{
  instrumentId = $instrument.id; quantity = 50; unitPrice = 25
}) "Publication de l’offre primaire"

$cleAchatPrimaire = "primaire-$suffixe"
$achatPrimaire = Exiger-Succes (Envoyer-Requete POST "/api/v1/offers/$($offrePrimaire.id)/executions" -Jeton $sessionBanque1.accessToken -CleIdempotence $cleAchatPrimaire -Corps @{ quantity = 20 }) 'Achat primaire'
$rejeu = Exiger-Succes (Envoyer-Requete POST "/api/v1/offers/$($offrePrimaire.id)/executions" -Jeton $sessionBanque1.accessToken -CleIdempotence $cleAchatPrimaire -Corps @{ quantity = 20 }) 'Rejeu idempotent'
Affirmer ($rejeu.id -eq $achatPrimaire.id) 'Le rejeu idempotent doit retourner la transaction initiale.'
$conflitIdempotence = Envoyer-Requete POST "/api/v1/offers/$($offrePrimaire.id)/executions" -Jeton $sessionBanque1.accessToken -CleIdempotence $cleAchatPrimaire -Corps @{ quantity = 19 }
Affirmer ($conflitIdempotence.Statut -eq 409 -and $conflitIdempotence.Donnees.code -eq 'IDEMPOTENCY_KEY_REUSED') "La réutilisation différente d’une clé doit être refusée."

Write-Host 'Revente bancaire, portefeuille client et contrôle du rollback…'
$offreSecondaire = Exiger-Succes (Envoyer-Requete POST '/api/v1/offers' -Jeton $sessionBanque1.accessToken -Corps @{
  instrumentId = $instrument.id; quantity = 10; unitPrice = 30
}) "Publication de l’offre secondaire"
$achatClient = Exiger-Succes (Envoyer-Requete POST "/api/v1/offers/$($offreSecondaire.id)/executions" -Jeton $client.accessToken -CleIdempotence "client-$suffixe" -Corps @{ quantity = 4 }) 'Achat du client'
$portefeuilleClient = Exiger-Succes (Envoyer-Requete GET '/api/v1/portfolio' -Jeton $client.accessToken) 'Lecture du portefeuille client'
$positionClient = @($portefeuilleClient.positions).Where({ $_.instrumentId -eq $instrument.id }) | Select-Object -First 1
Affirmer ($positionClient.quantity -eq 4 -and [decimal]$portefeuilleClient.cashBalance -eq 4880) 'Le portefeuille client doit contenir 4 actions et 4 880 TND.'

$avantRollback = Exiger-Succes (Envoyer-Requete GET '/api/v1/portfolio' -Jeton $sessionBanque2.accessToken) 'Portefeuille avant rollback'
$achatInvalide = Envoyer-Requete POST "/api/v1/offers/$($offrePrimaire.id)/executions" -Jeton $sessionBanque2.accessToken -CleIdempotence "rollback-$suffixe" -Corps @{ quantity = 31 }
Affirmer ($achatInvalide.Statut -eq 409 -and $achatInvalide.Donnees.code -eq 'OFFER_QUANTITY_EXCEEDED') "L’achat supérieur au solde doit être refusé."
$apresRollback = Exiger-Succes (Envoyer-Requete GET '/api/v1/portfolio' -Jeton $sessionBanque2.accessToken) 'Portefeuille après rollback'
Affirmer ([decimal]$avantRollback.cashBalance -eq [decimal]$apresRollback.cashBalance) 'Le solde bancaire ne doit pas changer après le rollback.'

Write-Host 'Achat concurrent de la dernière action…'
$offreFinale = Exiger-Succes (Envoyer-Requete POST '/api/v1/offers' -Jeton $sessionSociete.accessToken -Corps @{
  instrumentId = $instrument.id; quantity = 1; unitPrice = 25
}) "Publication de l’offre concurrente"
$blocAchat = {
  param($Base, $OffreId, $Jeton, $Cle)
  $reponse = Invoke-WebRequest -Uri "$Base/api/v1/offers/$OffreId/executions" -Method POST `
    -Headers @{ Authorization = "Bearer $Jeton"; 'Idempotency-Key' = $Cle } `
    -ContentType 'application/json' -Body '{"quantity":1}' -SkipHttpErrorCheck
  [int]$reponse.StatusCode
}
$tache1 = Start-Job $blocAchat -ArgumentList $UrlBase, $offreFinale.id, $sessionBanque1.accessToken, "concurrence-a-$suffixe"
$tache2 = Start-Job $blocAchat -ArgumentList $UrlBase, $offreFinale.id, $sessionBanque2.accessToken, "concurrence-b-$suffixe"
$statutsConcurrents = @($tache1, $tache2) | Wait-Job | Receive-Job
@($tache1, $tache2) | Remove-Job -Force
Affirmer (@($statutsConcurrents.Where({ $_ -eq 200 })).Count -eq 1) 'Un seul achat concurrent doit réussir.'
Affirmer (@($statutsConcurrents.Where({ $_ -eq 409 })).Count -eq 1) "L’autre achat concurrent doit être refusé."

Write-Host 'Confirmation et vérification des preuves Fabric…'
$preuvePrimaire = Attendre-Preuve $sessionBanque1.accessToken $achatPrimaire.id
$preuveClient = Attendre-Preuve $client.accessToken $achatClient.id

Write-Host ''
Write-Host 'Tous les contrôles fonctionnels Docker ont réussi.' -ForegroundColor Green
Write-Host "Instrument : $($instrument.symbol) ($($instrument.id))"
Write-Host "Transaction primaire : $($achatPrimaire.id) — Fabric $($preuvePrimaire.fabricTransactionId)"
Write-Host "Transaction client : $($achatClient.id) — Fabric $($preuveClient.fabricTransactionId)"
Write-Host 'Concurrence : un succès HTTP 200 et un refus HTTP 409.'
