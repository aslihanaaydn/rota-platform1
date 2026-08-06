[CmdletBinding()]
param(
    [switch]$Build,
    [switch]$SkipBuild,
    [string]$EnvFile = $env:ROTAPLATFORM_ENV_FILE,
    [ValidateRange(30, 300)]
    [int]$WaitSeconds = 150
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$runtimeDirectory = Join-Path $repoRoot ".runtime"
$stateFile = Join-Path $runtimeDirectory "temporary-public-server.json"
$chatTunnelName = "rotaplatform-rotachat-quick-tunnel"
$trackingTunnelName = "rotaplatform-rotatakip-quick-tunnel"
$legacyTunnelName = "rotachat-quick-tunnel"
$tunnelNames = @($chatTunnelName, $trackingTunnelName, $legacyTunnelName)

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

function Remove-TunnelContainers {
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
        }
    }
}

function Start-QuickTunnel {
    param(
        [Parameter(Mandatory)][string]$Name,
        [Parameter(Mandatory)][string]$OriginUrl
    )

    Invoke-Docker -Arguments @(
        "run",
        "--detach",
        "--name",
        $Name,
        "--network",
        "rotachat_network",
        "cloudflare/cloudflared:latest",
        "tunnel",
        "--no-autoupdate",
        "--url",
        $OriginUrl
    )
}

function Wait-ForTunnelUrl {
    param(
        [Parameter(Mandatory)][string]$ContainerName,
        [int]$TimeoutSeconds
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $previousErrorActionPreference = $ErrorActionPreference
        try {
            # cloudflared writes informational output to stderr.
            $ErrorActionPreference = "Continue"
            $logs = docker logs $ContainerName 2>&1 | Out-String
            $logsExitCode = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }

        if ($logsExitCode -ne 0) {
            throw "Cloudflare tunnel logs could not be read."
        }

        $match = [regex]::Match(
            $logs,
            "https://[a-z0-9-]+\.trycloudflare\.com",
            [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
        )
        if ($match.Success) {
            return $match.Value
        }

        $running = docker inspect `
            --format "{{.State.Running}}" `
            $ContainerName 2>$null
        if ($LASTEXITCODE -ne 0 -or $running.Trim() -ne "true") {
            throw "Cloudflare tunnel stopped before producing a public URL."
        }

        Start-Sleep -Seconds 2
    }

    throw "Cloudflare did not provide a public URL within $TimeoutSeconds seconds."
}

function Test-PublicPath {
    param(
        [Parameter(Mandatory)][string]$PublicUrl,
        [Parameter(Mandatory)][string]$Path,
        [switch]$SocketHandshake
    )

    $targetUrl = "$($PublicUrl.TrimEnd('/'))$Path"
    if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
        $curlArguments = @(
            "--silent",
            "--show-error",
            "--fail",
            "--max-time",
            "12"
        )

        if (Get-Command Resolve-DnsName -ErrorAction SilentlyContinue) {
            try {
                $record = Resolve-DnsName `
                    -Name ([Uri]$PublicUrl).DnsSafeHost `
                    -Server "1.1.1.1" `
                    -Type A `
                    -ErrorAction Stop |
                    Where-Object { $_.IPAddress } |
                    Select-Object -First 1
                if ($record.IPAddress) {
                    $curlArguments += @(
                        "--resolve",
                        "$(([Uri]$PublicUrl).DnsSafeHost):443:$($record.IPAddress)"
                    )
                }
            } catch {
                return $false
            }
        }

        $output = & curl.exe @curlArguments $targetUrl 2>$null
        if ($LASTEXITCODE -ne 0) {
            return $false
        }
        if ($SocketHandshake) {
            return ($output | Out-String) -match '^0\{'
        }
        return $true
    }

    try {
        $response = Invoke-WebRequest `
            -Uri $targetUrl `
            -UseBasicParsing `
            -TimeoutSec 12
        if ($SocketHandshake) {
            return $response.StatusCode -eq 200 -and $response.Content -match '^0\{'
        }
        return $response.StatusCode -eq 200
    } catch {
        return $false
    }
}

function Wait-ForPublicApplication {
    param(
        [Parameter(Mandatory)][string]$Name,
        [Parameter(Mandatory)][string]$PublicUrl,
        [switch]$IncludeSocket,
        [int]$TimeoutSeconds
    )

    $checks = @(
        @{ Path = "/healthz"; Socket = $false },
        @{ Path = "/api/health"; Socket = $false }
    )
    if ($IncludeSocket) {
        $checks += @{ Path = "/socket.io/?EIO=4&transport=polling"; Socket = $true }
    }

    Write-Host "Waiting for public $Name checks..."
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $allReady = $true
        foreach ($check in $checks) {
            if (-not (Test-PublicPath `
                -PublicUrl $PublicUrl `
                -Path $check.Path `
                -SocketHandshake:$check.Socket)) {
                $allReady = $false
                break
            }
        }
        if ($allReady) {
            Write-Host "PASS public $Name" -ForegroundColor Green
            return
        }
        Start-Sleep -Seconds 2
    }

    throw "Cloudflare created $PublicUrl, but $Name did not become ready."
}

function Set-RotaTakipRotaChatUrl {
    param([Parameter(Mandatory)][string]$Url)

    $previousValue = [Environment]::GetEnvironmentVariable(
        "ROTACHAT_WEB_URL",
        "Process"
    )
    try {
        $env:ROTACHAT_WEB_URL = $Url
        Invoke-Docker -Arguments @(
            "compose",
            "--env-file",
            $script:resolvedEnvFile,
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

Set-Location $repoRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker was not found. Install and start Docker Desktop first."
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Docker Engine is not running. Start Docker Desktop and try again."
}

$resolvedEnvFile = Resolve-PlatformEnvFile -RequestedEnvFile $EnvFile
$configuredRotaChatUrl = Get-EnvValue `
    -Path $resolvedEnvFile `
    -Name "ROTACHAT_WEB_URL" `
    -DefaultValue "http://localhost:5173"
$chatUrl = $null
$trackingUrl = $null
$trackingApiUsesPublicChat = $false

try {
    Write-Host "Starting the complete Rota Platform stack..."
    & (Join-Path $PSScriptRoot "start-dev-docker.ps1") `
        -EnvFile $resolvedEnvFile `
        -SkipBuild:$SkipBuild

    Remove-TunnelContainers

    Write-Host "Starting the RotaChat Cloudflare tunnel..."
    Start-QuickTunnel `
        -Name $chatTunnelName `
        -OriginUrl "http://rotachat-web:8080"
    $chatUrl = Wait-ForTunnelUrl `
        -ContainerName $chatTunnelName `
        -TimeoutSeconds $WaitSeconds
    Wait-ForPublicApplication `
        -Name "RotaChat" `
        -PublicUrl $chatUrl `
        -IncludeSocket `
        -TimeoutSeconds $WaitSeconds

    Write-Host "Connecting RotaTakip iframe links to public RotaChat..."
    $trackingApiUsesPublicChat = $true
    Set-RotaTakipRotaChatUrl -Url $chatUrl

    Write-Host "Starting the RotaTakip Cloudflare tunnel..."
    Start-QuickTunnel `
        -Name $trackingTunnelName `
        -OriginUrl "http://rotatakip-web:8080"
    $trackingUrl = Wait-ForTunnelUrl `
        -ContainerName $trackingTunnelName `
        -TimeoutSeconds $WaitSeconds
    Wait-ForPublicApplication `
        -Name "RotaTakip" `
        -PublicUrl $trackingUrl `
        -TimeoutSeconds $WaitSeconds

    New-Item -ItemType Directory -Path $runtimeDirectory -Force | Out-Null
    @{
        startedAt = (Get-Date).ToString("o")
        envFile = $resolvedEnvFile
        configuredRotaChatUrl = $configuredRotaChatUrl
        rotaChatUrl = $chatUrl
        rotaTakipUrl = $trackingUrl
    } | ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding UTF8
} catch {
    Write-Warning "Temporary publication failed; cleaning up tunnel state."
    try {
        Remove-TunnelContainers
    } catch {
        Write-Warning $_.Exception.Message
    }
    if ($trackingApiUsesPublicChat) {
        try {
            Set-RotaTakipRotaChatUrl -Url $configuredRotaChatUrl
        } catch {
            Write-Warning "RotaTakip local chat URL could not be restored automatically."
        }
    }
    Remove-Item -LiteralPath $stateFile -Force -ErrorAction SilentlyContinue
    throw
}

Write-Host ""
Write-Host "Rota Platform is public and ready." -ForegroundColor Green
Write-Host ""
Write-Host "RotaChat"
Write-Host "  Local:  http://localhost:5173"
Write-Host "  Public: $chatUrl" -ForegroundColor Cyan
Write-Host ""
Write-Host "RotaTakip"
Write-Host "  Local:  http://localhost:5174"
Write-Host "  Public: $trackingUrl" -ForegroundColor Cyan
Write-Host ""
Write-Host "These URLs are temporary and change on each publication."
Write-Host "Stop public access with: npm.cmd run platform:unpublish"
