# Affiche en direct les communications entre les microservices, en couleur et avec une explication.
#   Instances principales : powershell -ExecutionPolicy Bypass -File logs-communications.ps1
#   Une 2e instance       : powershell -ExecutionPolicy Bypass -File logs-communications.ps1 -Conteneur policy-2
# Ctrl + C arrête seulement l'affichage, pas les services.
param([string]$Conteneur = "")

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Set-Location -LiteralPath $PSScriptRoot

$MS = @{ "property" = "MS1"; "policy" = "MS2"; "pricing" = "MS3"; "claims" = "MS4"; "risk-engine" = "MS5" }

# Appels synchrones : "source>cible chemin" -> explication (la première ligne qui correspond est utilisée)
$Appels = @(
    @("^MS1>MS5 /zones", "MS1 demande à MS5 la zone à risque du logement"),
    @("^MS1>MS3 /internal/quotes", "MS1 demande un devis à MS3"),
    @("^MS3>MS5 /zones/.+/score", "MS3 demande à MS5 le score de la zone pour calculer la prime"),
    @("^MS[24]>MS1 /api/proprietaires/me", "demande à MS1 qui est le client connecté"),
    @("^MS[24]>MS1 /api/proprietaires", "cherche le propriétaire dans MS1 (appel fait par un admin)"),
    @("^MS4>MS2 /internal/policies/\d+/coverage", "MS4 vérifie le contrat dans MS2 : propriétaire, statut, plafond, franchise"),
    @("^MS4>MS2 /internal/policies", "MS4 demande à MS2 les contrats actifs de la zone en alerte")
)

# Messages RabbitMQ : explication à la publication, puis à la réception par service
$Messages = @{
    "policy.issued"            = @{ pub = "contrat validé, MS1 et MS3 sont prévenus"; MS1 = "le logement passe à ASSUREE"; MS3 = "le devis passe à ACCEPTED" }
    "hazard.alert.issued"      = @{ pub = "alerte inondation, MS2 et MS4 sont prévenus" }
    "claim.settled"            = @{ pub = "sinistre payé, MS5 est prévenu"; MS5 = "l'alerte est confirmée et le score de la zone recalculé" }
    "claim.preclaim.dismissed" = @{ pub = "pré-sinistre écarté, MS5 est prévenu"; MS5 = "MS5 note qu'il n'y a pas eu de dégâts" }
    "risk.zone.updated"        = @{ pub = "le score de la zone a changé, MS3 est prévenu"; MS3 = "MS3 met à jour son score pour les prochaines primes" }
    "propriete.deleted"        = @{ pub = "logement supprimé, MS3 est prévenu"; MS3 = "les devis du logement expirent" }
    "quote.expired"            = @{ pub = "devis expiré, MS1 est prévenu"; MS1 = "le logement redevient ENREGISTREE" }
}

function Afficher($type, $couleur, $trajet, $detail, $explication) {
    Write-Host (Get-Date -Format "HH:mm:ss") -NoNewline -ForegroundColor DarkGray
    Write-Host " " -NoNewline
    Write-Host (" " + $type.PadRight(10) + " ") -NoNewline -ForegroundColor White -BackgroundColor $couleur
    Write-Host ("  " + $trajet.PadRight(17)) -NoNewline -ForegroundColor White
    Write-Host $detail -ForegroundColor Gray
    if ($explication) { Write-Host ("                       # " + $explication) -ForegroundColor Green }
}

function NomMS($texte) {
    foreach ($cle in $MS.Keys) { if ($texte.ToLower().StartsWith($cle)) { return $MS[$cle] } }
    return $texte
}

function Traiter($ligne) {
    if ($Conteneur) { $qui = NomMS $Conteneur; $texte = $ligne }
    elseif ($ligne -match '^(\S+)\s*\|\s?(.*)$') { $qui = NomMS $Matches[1]; $texte = $Matches[2] }
    else { return }
    if ($texte -match '^\s*(Hibernate:|at )') { return }

    # ----- Synchrone : appel, réponse, échec -----
    if ($texte -match '\[\w+#\w+\] ---> (GET|POST|PUT|PATCH|DELETE) https?://([^/\s]+)(/\S*)') {
        $methode = $Matches[1]; $cible = NomMS $Matches[2]; $chemin = $Matches[3]
        $explication = ""
        foreach ($a in $Appels) { if ("$qui>$cible $chemin" -match $a[0]) { $explication = $a[1]; break } }
        Afficher "SYNCHRONE" "DarkBlue" "$qui -> $cible" "$methode $chemin" $explication
    }
    elseif ($texte -match '\[(\w+)#\w+\] <--- HTTP/\S+ (\d{3})') {
        $code = $Matches[2]
        $couleur = "DarkBlue"; if ([int]$code -ge 400) { $couleur = "DarkRed" }
        Afficher "SYNCHRONE" $couleur "$qui <- réponse" "HTTP $code" ""
    }
    elseif ($texte -match '\[(\w+)#\w+\] <--- ERROR (\w+)') {
        Afficher "PANNE" "DarkRed" "$qui" "pas de réponse ($($Matches[2]))" ""
    }
    elseif ($texte -match 'PENDING_CHECK : ') {
        Afficher "PANNE" "DarkRed" "MS4 -> MS2" "MS2 ne répond pas" "le sinistre est gardé en PENDING_CHECK, il sera revérifié plus tard"
    }
    elseif ($texte -match 'MS5 indisponible') {
        Afficher "PANNE" "DarkRed" "MS3 -> MS5" "MS5 ne répond pas" "MS3 utilise le dernier score gardé dans son cache"
    }
    elseif ($texte -match 'Appel property-service') {
        Afficher "PANNE" "DarkRed" "$qui -> MS1" "MS1 ne répond pas" "le client reçoit une erreur 503 claire"
    }

    # ----- Asynchrone : RabbitMQ -----
    elseif ($texte -match '(policy\.issued|hazard\.alert\.issued|claim\.settled|claim\.preclaim\.dismissed|risk\.zone\.updated|propriete\.deleted|quote\.expired) (publi|re\S{1,4}u|trait)') {
        $nom = $Matches[1]; $action = $Matches[2]
        $infos = @()
        if ($texte -match "zone(Id)?['""]?[=:]\s?['""]?(Z\d+)") { $infos += "zone " + $Matches[2] }
        if ($texte -match "zone_id['""]?: ['""](Z\d+)") { $infos += "zone " + $Matches[1] }
        if ($texte -match 'policy=(\d+)') { $infos += "contrat " + $Matches[1] }
        if ($texte -match 'paidAmount=([\d.]+)') { $infos += $Matches[1] + " TND" }
        if ($texte -match 'score (\d+) -> (\d+)') { $infos += "score " + $Matches[1] + " -> " + $Matches[2] }
        $detail = $nom; if ($infos.Count -gt 0) { $detail += "  (" + ($infos -join ", ") + ")" }
        if ($action -eq "publi") { Afficher "ASYNCHRONE" "DarkMagenta" "$qui -> RabbitMQ" $detail $Messages[$nom].pub }
        else { Afficher "ASYNCHRONE" "DarkMagenta" "RabbitMQ -> $qui" $detail $Messages[$nom][$qui] }
    }
    elseif ($texte -match 'Alerte \S+ (RED|ORANGE) zone (\S+) : (\d*)') {
        $detail = "hazard.alert.issued  (zone $($Matches[2]), $($Matches[1]))"; $n = $Matches[3]
        $explication = "alerte orange : pas de pré-sinistre"
        if ($qui -eq "MS2") { $explication = "MS2 signale l'alerte sur $n contrat(s)" }
        elseif ($n) { $explication = "MS4 ouvre $n pré-sinistre(s)" }
        Afficher "ASYNCHRONE" "DarkMagenta" "RabbitMQ -> $qui" $detail $explication
    }

    # ----- Résultats métier -----
    elseif ($texte -match 'S1 : MS5 .*zoneId=(\S+)') { Afficher "RESULTAT" "DarkGreen" $qui "zone du logement : $($Matches[1])" "" }
    elseif ($texte -match 'S2 : devis (\d+) ') { Afficher "RESULTAT" "DarkGreen" $qui "devis $($Matches[1]) créé, logement TARIFEE" "" }
    elseif ($texte -match 'Score de la zone (\S+) .*: (\d+)\s*$') { Afficher "RESULTAT" "DarkGreen" $qui "score de $($Matches[1]) : $($Matches[2])" "" }
    elseif ($texte -match 'PendingCheckJob : (\d+)') { Afficher "RESULTAT" "DarkGreen" $qui "$($Matches[1]) sinistre(s) revérifié(s)" "" }
}

Write-Host "Communications GeoRisk en direct (Ctrl + C pour arrêter)" -ForegroundColor Cyan
Write-Host "  Bleu = synchrone (on attend la réponse)   Violet = asynchrone (RabbitMQ)   Vert = résultat   Rouge = panne" -ForegroundColor DarkGray
Write-Host ""

if ($Conteneur) {
    docker logs -f --tail 0 $Conteneur | ForEach-Object { Traiter $_ }
} else {
    docker compose logs -f --tail 0 --no-color property-service policy-service pricing-service claims-service risk-engine-service |
        ForEach-Object { Traiter $_ }
}
