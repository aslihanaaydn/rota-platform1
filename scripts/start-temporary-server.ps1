[CmdletBinding()]
param(
    [switch]$Build,
    [switch]$SkipBuild,
    [string]$EnvFile = $env:ROTAPLATFORM_ENV_FILE,
    [ValidateRange(30, 300)]
    [int]$WaitSeconds = 150,
    [ValidateRange(1, 5)]
    [int]$TunnelAttempts = 3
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
        $candidate = Join-Path $repoRoot ".env.docker.dev"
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

function Remove-TunnelContainer {
    param([Parameter(Mandatory)][string]$Name)

    $existing = docker ps `
        --all `
        --filter "name=^/$Name$" `
        --format "{{.Names}}"
    if ($LASTEXITCODE -ne 0) {
        throw "Docker tunnel containers could not be inspected."
    }
    if ($existing -contains $Name) {
        Invoke-Docker -Arguments @("rm", "--force", $Name) | Out-Null
    }
}

function Remove-TunnelContainers {
    foreach ($name in $tunnelNames) {
        Remove-TunnelContainer -Name $name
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
    ) | Out-Null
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
            "12",
            "--noproxy",
            "*"
        )

        $previousErrorActionPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = "Continue"
            $output = & curl.exe @curlArguments $targetUrl 2>$null
            $curlExitCode = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }
        if ($curlExitCode -ne 0) {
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

function Wait-ForTunnelDns {
    param(
        [Parameter(Mandatory)][string]$PublicUrl,
        [int]$TimeoutSeconds = 30
    )

    $hostName = ([Uri]$PublicUrl).DnsSafeHost
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)

    # Poll a public resolver first so Windows does not cache a premature NXDOMAIN.
    if (Get-Command Resolve-DnsName -ErrorAction SilentlyContinue) {
        $registered = $false
        while ((Get-Date) -lt $deadline) {
            try {
                $record = Resolve-DnsName `
                    -Name $hostName `
                    -Server "1.1.1.1" `
                    -Type A `
                    -ErrorAction Stop |
                    Where-Object { $_.IPAddress } |
                    Select-Object -First 1
                if ($record) {
                    $registered = $true
                    break
                }
            } catch {
                Start-Sleep -Seconds 2
            }
        }
        if (-not $registered) {
            throw "Cloudflare DNS did not publish $hostName in time."
        }
    }

    Start-Sleep -Seconds 5
    try {
        $addresses = [System.Net.Dns]::GetHostAddresses($hostName)
        if (@($addresses).Count -eq 0) {
            throw "No address was returned."
        }
    } catch {
        throw "The public hostname $hostName is not usable through this computer's normal DNS yet."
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

function Start-VerifiedQuickTunnel {
    param(
        [Parameter(Mandatory)][string]$ContainerName,
        [Parameter(Mandatory)][string]$OriginUrl,
        [Parameter(Mandatory)][string]$ApplicationName,
        [switch]$IncludeSocket,
        [int]$TimeoutSeconds,
        [int]$MaxAttempts
    )

    for ($attempt = 1; $attempt -le $MaxAttempts; $attempt++) {
        Write-Host "Starting $ApplicationName Cloudflare tunnel (attempt $attempt/$MaxAttempts)..."
        Remove-TunnelContainer -Name $ContainerName
        Start-QuickTunnel -Name $ContainerName -OriginUrl $OriginUrl

        try {
            $publicUrl = Wait-ForTunnelUrl `
                -ContainerName $ContainerName `
                -TimeoutSeconds ([Math]::Min($TimeoutSeconds, 60))
            Write-Host "Cloudflare assigned $publicUrl"
            Wait-ForTunnelDns -PublicUrl $publicUrl -TimeoutSeconds 30
            Wait-ForPublicApplication `
                -Name $ApplicationName `
                -PublicUrl $publicUrl `
                -IncludeSocket:$IncludeSocket `
                -TimeoutSeconds $TimeoutSeconds
            return $publicUrl
        } catch {
            $failureMessage = $_.Exception.Message
            Remove-TunnelContainer -Name $ContainerName
            if ($attempt -lt $MaxAttempts) {
                Write-Warning "$ApplicationName tunnel was not usable: $failureMessage Retrying with a new URL."
            } else {
                throw "$ApplicationName could not be published after $MaxAttempts attempts. Last error: $failureMessage"
            }
        }
    }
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

& (Join-Path $PSScriptRoot "ensure-docker-engine.ps1")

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

    $chatUrl = Start-VerifiedQuickTunnel `
        -ContainerName $chatTunnelName `
        -OriginUrl "http://rotachat-web:8080" `
        -ApplicationName "RotaChat" `
        -IncludeSocket `
        -TimeoutSeconds $WaitSeconds `
        -MaxAttempts $TunnelAttempts

    Write-Host "Connecting RotaTakip iframe links to public RotaChat..."
    $trackingApiUsesPublicChat = $true
    Set-RotaTakipRotaChatUrl -Url $chatUrl

    $trackingUrl = Start-VerifiedQuickTunnel `
        -ContainerName $trackingTunnelName `
        -OriginUrl "http://rotatakip-web:8080" `
        -ApplicationName "RotaTakip" `
        -TimeoutSeconds $WaitSeconds `
        -MaxAttempts $TunnelAttempts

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
