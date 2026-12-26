# Fabrique le .jar de chaque service Java (necessaire avant "docker compose build").
# Arreter les services dans IntelliJ avant de lancer ce script.
if (-not $env:JAVA_HOME -or -not (Test-Path -LiteralPath "$env:JAVA_HOME\bin\java.exe" -ErrorAction SilentlyContinue)) {
    $jdk = Get-ChildItem "C:\Program Files\Java", "C:\Program Files\Eclipse Adoptium", "$env:USERPROFILE\.jdks" -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '17' -and (Test-Path "$($_.FullName)\bin\javac.exe") } | Select-Object -First 1
    if (-not $jdk) { Write-Host "JDK 17 introuvable : definir JAVA_HOME" -ForegroundColor Red; exit 1 }
    $env:JAVA_HOME = $jdk.FullName
}
Write-Host "JDK : $env:JAVA_HOME"

$services = "discovery", "config-server", "gateway", "microservices\property-service", "microservices\policy-service",
            "microservices\pricing-service", "microservices\claims-service"
foreach ($s in $services) {
    Write-Host "== $s" -ForegroundColor Cyan
    Push-Location -LiteralPath (Join-Path $PSScriptRoot $s)
    & .\mvnw.cmd -q -B package -DskipTests
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) { Write-Host "Echec : $s" -ForegroundColor Red; exit 1 }
}
Write-Host "Tous les .jar sont prets." -ForegroundColor Green
