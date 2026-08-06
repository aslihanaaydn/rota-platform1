[CmdletBinding()]
param(
    [switch]$StopStack,
    [string]$EnvFile = $env:ROTAPLATFORM_ENV_FILE,
    [ValidateRange(10, 180)]
    [int]$WaitSeconds = 60
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$stateFile = Join-Path $repoRoot ".runtime\temporary-public-server.json"
$tunnelNames = @(
    "rotaplatform-rotachat-quick-tunnel",
    "rotaplatform-rotatakip-quick-tunnel",
    "rotachat-quick-tunnel"
)

function Resolve-PlatformEnvFile {
    param([string]$RequestedEnvFile)

    if ($RequestedEnvFile) {
        $candidate = if ([System.IO.Path]::IsPathRooted($RequestedEnvFile)) {
            $RequestedEnvFile
        } else {
            Join-Path $repoRoot $RequestedEnvFile
        }
    } else {
        $localEnvFile = Join-Path $repoRoot ".env"
        $candidate = if (Test-Path -LiteralPath $localEnvFile) {
            $localEnvFile
        } else {
            Join-Path $repoRoot ".env.docker.dev"
        }
    }
    if (-not (Test-Path -LiteralPath $candidate)) {
        throw "Environment file was not found: $candidate"
    }
    return (Resolve-Path -LiteralPath $candidate).Path
}

function Get-EnvValue {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$Name,
        [string]$DefaultValue
    )

    $prefix = "$Name="
    $line = Get-Content -LiteralPath $Path | Where-Object {
        $_.TrimStart().StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)
    } | Select-Object -First 1
    if (-not $line) {
        return $DefaultValue
    }
    return $line.Substring($line.IndexOf("=") + 1).Trim()
}

function Invoke-Docker {
    param([Parameter(Mandatory)][string[]]$Arguments)

    & docker @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Docker command failed: docker $($Arguments -join ' ')"
    }
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker was not found."
}

Set-Location $repoRoot
$state = $null
if (Test-Path -LiteralPath $stateFile) {
    try {
        $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
    } catch {
        Write-Warning "Temporary publication state could not be read."
    }
}

$requestedEnvFile = if ($EnvFile) {
    $EnvFile
} elseif ($state -and $state.envFile) {
    $state.envFile
} else {
    $null
}
$resolvedEnvFile = Resolve-PlatformEnvFile -RequestedEnvFile $requestedEnvFile
$configuredRotaChatUrl = if ($state -and $state.configuredRotaChatUrl) {
    $state.configuredRotaChatUrl
} else {
    Get-EnvValue `
        -Path $resolvedEnvFile `
        -Name "ROTACHAT_WEB_URL" `
        -DefaultValue "http://localhost:5173"
}

$removedAnyTunnel = $false
foreach ($name in $tunnelNames) {
    $existing = docker ps `
        --all `
        --filter "name=^/$name$" `
        --format "{{.Names}}"
    if ($LASTEXITCODE -ne 0) {
        throw "Docker tunnel containers could not be inspected."
    }
    if ($existing -contains $name) {
        Invoke-Docker -Arguments @("rm", "--force", $name)
        $removedAnyTunnel = $true
    }
}

if ($StopStack) {
    Invoke-Docker -Arguments @(
        "compose",
        "--env-file",
        $resolvedEnvFile,
        "stop"
    )
    Write-Host "Public access and local Rota Platform services stopped." -ForegroundColor Green
} else {
    $trackingApiId = docker compose `
        --env-file $resolvedEnvFile `
        ps `
        --status running `
        --quiet `
        rotatakip-api
    if ($LASTEXITCODE -ne 0) {
        throw "RotaTakip service state could not be inspected."
    }

    if ($trackingApiId -and ($state -or $removedAnyTunnel)) {
        $previousValue = [Environment]::GetEnvironmentVariable(
            "ROTACHAT_WEB_URL",
            "Process"
        )
        try {
            $env:ROTACHAT_WEB_URL = $configuredRotaChatUrl
            Invoke-Docker -Arguments @(
                "compose",
                "--env-file",
                $resolvedEnvFile,
                "up",
                "-d",
                "--no-deps",
                "--force-recreate",
                "rotatakip-api"
            )
        } finally {
            if ($null -eq $previousValue) {
                Remove-Item Env:ROTACHAT_WEB_URL -ErrorAction SilentlyContinue
            } else {
                $env:ROTACHAT_WEB_URL = $previousValue
            }
        }

        & (Join-Path $PSScriptRoot "verify-platform-readiness.ps1") `
            -TimeoutSeconds $WaitSeconds
    }

    if ($removedAnyTunnel) {
        Write-Host "Public access stopped; local services remain available." -ForegroundColor Green
    } else {
        Write-Host "No temporary public tunnel was running."
    }
}

Remove-Item -LiteralPath $stateFile -Force -ErrorAction SilentlyContinue
