param(
    [string]$EnvFile = $env:ROTAPLATFORM_ENV_FILE,
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$localEnvFile = Join-Path $repoRoot ".env"
$sharedDevEnvFile = Join-Path $repoRoot ".env.docker.dev"
$envFile = if ($EnvFile) {
    if ([System.IO.Path]::IsPathRooted($EnvFile)) {
        $EnvFile
    } else {
        Join-Path $repoRoot $EnvFile
    }
} elseif (Test-Path -LiteralPath $localEnvFile) {
    $localEnvFile
} else {
    $sharedDevEnvFile
}
if (-not (Test-Path -LiteralPath $envFile)) {
    throw "Environment file was not found: $envFile"
}
$volumeName = "chat-app-demo_postgres_data"
$volumeSetting = Get-Content -LiteralPath $envFile | Where-Object {
    $_ -match '^POSTGRES_VOLUME_NAME=(.+)$'
} | Select-Object -First 1
if ($volumeSetting -and $volumeSetting -match '^POSTGRES_VOLUME_NAME=(.+)$') {
    $volumeName = $matches[1].Trim()
}

Push-Location $repoRoot
try {
    docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Engine is not running. Start Docker Desktop and try again."
    }

    $existingVolumes = @(docker volume ls --quiet --filter "name=$volumeName")
    if ($LASTEXITCODE -ne 0) {
        throw "Could not inspect Docker volumes."
    }
    if ($existingVolumes -notcontains $volumeName) {
        docker volume create $volumeName | Out-Null
        if ($LASTEXITCODE -ne 0) {
            throw "Could not create Docker volume '$volumeName'."
        }
    }

    docker compose --env-file $envFile config --quiet
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose configuration is invalid."
    }

    $composeArguments = @(
        "compose",
        "--env-file",
        $envFile,
        "up",
        "-d"
    )
    if (-not $SkipBuild) {
        $composeArguments += "--build"
    }
    $composeArguments += @(
        "--remove-orphans",
        "--wait",
        "--wait-timeout",
        "180"
    )

    & docker @composeArguments
    if ($LASTEXITCODE -ne 0) {
        throw "Rota Platform containers did not become ready."
    }

    & (Join-Path $PSScriptRoot "verify-platform-readiness.ps1")

    Write-Host ""
    Write-Host "Rota Platform development stack is ready." -ForegroundColor Green
    Write-Host "Environment: $([System.IO.Path]::GetFileName($envFile))"
    Write-Host "RotaChat:  http://localhost:5173"
    Write-Host "RotaTakip: http://localhost:5174"
    Write-Host "RotaChat API docs: http://localhost:3000/api/docs"
    Write-Host "Demo password: rota1234"
}
finally {
    Pop-Location
}
