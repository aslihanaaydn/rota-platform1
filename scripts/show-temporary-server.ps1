[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$stateFile = Join-Path $repoRoot ".runtime\temporary-public-server.json"

function Test-PublicUrl {
    param(
        [Parameter(Mandatory)][string]$Name,
        [Parameter(Mandatory)][string]$Url
    )

    $hostName = ([Uri]$Url).DnsSafeHost
    try {
        $addresses = [System.Net.Dns]::GetHostAddresses($hostName)
        if (@($addresses).Count -eq 0) {
            throw "No DNS address was returned."
        }
    } catch {
        Write-Host "FAIL $Name DNS: $hostName" -ForegroundColor Red
        return $false
    }

    $httpReady = $false
    if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
        $previousErrorActionPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = "Continue"
            & curl.exe `
                --silent `
                --show-error `
                --fail `
                --max-time 12 `
                --noproxy "*" `
                "$($Url.TrimEnd('/'))/api/health" | Out-Null
            $httpReady = $LASTEXITCODE -eq 0
        } finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }
    } else {
        try {
            $response = Invoke-WebRequest `
                -Uri "$($Url.TrimEnd('/'))/api/health" `
                -UseBasicParsing `
                -TimeoutSec 12
            $httpReady = $response.StatusCode -eq 200
        } catch {
            $httpReady = $false
        }
    }

    if (-not $httpReady) {
        Write-Host "FAIL $Name HTTP: $Url" -ForegroundColor Red
        return $false
    }

    Write-Host "PASS ${Name}: $Url" -ForegroundColor Green
    return $true
}

if (-not (Test-Path -LiteralPath $stateFile)) {
    Write-Host "No temporary publication is recorded." -ForegroundColor Yellow
    Write-Host "Start one with: npm.cmd run platform:publish"
    exit 1
}

try {
    $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
} catch {
    throw "Temporary publication state is unreadable. Run platform:unpublish, then publish again."
}

$checksPassed = $true
$checksPassed = (Test-PublicUrl -Name "RotaChat" -Url $state.rotaChatUrl) -and $checksPassed
$checksPassed = (Test-PublicUrl -Name "RotaTakip" -Url $state.rotaTakipUrl) -and $checksPassed

if (-not $checksPassed) {
    Write-Host "One or more temporary URLs are unusable. Publish again to generate fresh URLs:" -ForegroundColor Yellow
    Write-Host "npm.cmd run platform:publish:fast"
    exit 1
}

Write-Host "Both temporary URLs are ready to share." -ForegroundColor Cyan
