$ErrorActionPreference = 'Stop'

$workspace = Split-Path -Parent $PSScriptRoot
$java = Get-Command java -ErrorAction SilentlyContinue
if (-not $java) { throw 'Java 21 est obligatoire.' }
$javaVersion = (& $java.Source -version 2>&1 | Select-Object -First 1) -join ''
if ($javaVersion -notmatch 'version "(?<major>\d+)\.' -or [int]$Matches.major -lt 21) {
  throw "Java 21 ou supérieur est obligatoire. Version détectée : $javaVersion"
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { throw 'Node.js 24.15 ou supérieur est obligatoire.' }
$nodeVersion = & $node.Source -p 'process.versions.node'
if ([version]$nodeVersion -lt [version]'24.15.0') {
  throw "Node.js 24.15 ou supérieur est obligatoire. Version détectée : $nodeVersion"
}

Push-Location (Join-Path $workspace 'backend')
try { .\mvnw.cmd test } finally { Pop-Location }

Push-Location (Join-Path $workspace 'frontend')
try {
  $env:NG_CLI_ANALYTICS = 'false'
  & $node.Source .\node_modules\@angular\cli\bin\ng.js test --watch=false --progress=false --isolate=false
  if ($LASTEXITCODE -ne 0) { throw 'Les tests du frontend ont échoué.' }
  & $node.Source .\node_modules\@angular\cli\bin\ng.js build --configuration production --progress=false
  if ($LASTEXITCODE -ne 0) { throw 'La construction du frontend a échoué.' }
  npm run e2e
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
