[CmdletBinding()]
param(
    [ValidateRange(10, 300)]
    [int]$TimeoutSeconds = 150
)

$ErrorActionPreference = "Stop"

function Test-DockerEngine {
    docker info *> $null
    return $LASTEXITCODE -eq 0
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker was not found. Install Docker Desktop and run this command again."
}

if (-not (Test-DockerEngine)) {
    $dockerDesktopPath = $null
    if ($env:OS -eq "Windows_NT") {
        $runningDesktop = Get-Process -Name "Docker Desktop" -ErrorAction SilentlyContinue |
            Where-Object { $_.Path } |
            Select-Object -First 1 -ExpandProperty Path
        $candidates = @(
            (Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop\Docker Desktop.exe"),
            (Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"),
            (Join-Path $env:LOCALAPPDATA "Programs\Docker\Docker\Docker Desktop.exe"),
            $runningDesktop
        ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique
        $dockerDesktopPath = $candidates | Select-Object -First 1
    }

    if ($dockerDesktopPath) {
        Write-Host "Docker Engine is not running; starting Docker Desktop..."
        Start-Process -FilePath $dockerDesktopPath -WindowStyle Hidden | Out-Null
        $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
        while ((Get-Date) -lt $deadline) {
            Start-Sleep -Seconds 3
            if (Test-DockerEngine) {
                Write-Host "Docker Engine is ready." -ForegroundColor Green
                break
            }
        }
    }
}

if (-not (Test-DockerEngine)) {
    throw "Docker Engine did not become ready within $TimeoutSeconds seconds. Open Docker Desktop, confirm virtualization is available, and try again."
}

docker compose version *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose is unavailable. Update Docker Desktop and try again."
}
