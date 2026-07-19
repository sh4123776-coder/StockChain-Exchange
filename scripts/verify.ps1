$ErrorActionPreference = 'Stop'

$workspace = Split-Path -Parent $PSScriptRoot
$java = Get-Command java -ErrorAction SilentlyContinue
$javaVersion = if ($java) { ((& $java.Source -version 2>&1 | Select-Object -First 1) -join '') } else { '' }
$javaValide = $javaVersion -match 'version "(?<major>\d+)\.' -and [int]$Matches.major -ge 21

$node = Get-Command node -ErrorAction SilentlyContinue
$nodeVersion = if ($node) { & $node.Source -p 'process.versions.node' } else { '0.0.0' }
$nodeValide = [version]$nodeVersion -ge [version]'24.15.0'

if ($javaValide) {
  Push-Location (Join-Path $workspace 'backend')
  try { .\mvnw.cmd test } finally { Pop-Location }
} else {
  $docker = Get-Command docker -ErrorAction SilentlyContinue
  if (-not $docker) { throw 'Java 21 ou Docker est obligatoire pour tester le backend.' }
  Write-Host "Java 21 local absent ($javaVersion). Exécution des tests backend dans Docker…"
  Push-Location $workspace
  try {
    docker build --target tests --tag stockchain-backend-tests:local .\backend
    if ($LASTEXITCODE -ne 0) { throw 'Les tests du backend dans Docker ont échoué.' }
  } finally {
    docker image rm stockchain-backend-tests:local --force 2>$null | Out-Null
    Pop-Location
  }
}

Push-Location (Join-Path $workspace 'frontend')
try {
  $env:NG_CLI_ANALYTICS = 'false'
  if ($nodeValide) {
    & $node.Source .\node_modules\@angular\cli\bin\ng.js test --watch=false --progress=false --isolate=false
    if ($LASTEXITCODE -ne 0) { throw 'Les tests du frontend ont échoué.' }
    & $node.Source .\node_modules\@angular\cli\bin\ng.js build --configuration production --progress=false
    if ($LASTEXITCODE -ne 0) { throw 'La construction du frontend a échoué.' }
    npm run e2e
  } else {
    $docker = Get-Command docker -ErrorAction SilentlyContinue
    if (-not $docker -or -not $node) { throw 'Node.js 24.15 ou Docker avec Node.js est obligatoire.' }
    Write-Host "Node.js 24.15 local absent ($nodeVersion). Exécution des tests Angular dans Docker…"
    docker build --target tests --tag stockchain-frontend-tests:local .
    if ($LASTEXITCODE -ne 0) { throw 'Les tests du frontend dans Docker ont échoué.' }
    docker image rm stockchain-frontend-tests:local --force 2>$null | Out-Null

    $santeDocker = Invoke-WebRequest http://localhost:8080/actuator/health -SkipHttpErrorCheck
    if ($santeDocker.StatusCode -ne 200) { throw 'La plateforme Docker doit être démarrée pour Playwright lorsque Node.js local est ancien.' }
    $ancienneUrl = $env:STOCKCHAIN_BASE_URL
    $env:STOCKCHAIN_BASE_URL = 'http://localhost:8080'
    try {
      & $node.Source .\node_modules\@playwright\test\cli.js test
    } finally {
      $env:STOCKCHAIN_BASE_URL = $ancienneUrl
    }
  }
  if ($LASTEXITCODE -ne 0) { throw 'Les parcours de bout en bout ont échoué.' }
} finally { Pop-Location }

Push-Location (Join-Path $workspace 'blockchain\chaincode')
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'La construction du contrat Fabric a échoué.' }
  npm test
  if ($LASTEXITCODE -ne 0) { throw 'Les tests du contrat Fabric ont échoué.' }
} finally { Pop-Location }

Push-Location $workspace
try { docker compose --profile fabric config --quiet } finally { Pop-Location }
