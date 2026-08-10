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

function Invoke-ComposeStartup {
    param(
        [Parameter(Mandatory)][string[]]$Arguments,
        [Parameter(Mandatory)][string]$EnvironmentFile,
        [Parameter(Mandatory)][string]$ReadinessScript
    )

    $cleanupArguments = @(
        "compose",
        "--env-file",
        $EnvironmentFile,
        "down",
        "--remove-orphans"
    )

    foreach ($attempt in 1..2) {
        $failure = $null
        & docker @Arguments
        if ($LASTEXITCODE -ne 0) {
            $failure = "Docker Compose returned a non-zero exit code."
        } else {
            try {
                & $ReadinessScript
                return
            } catch {
                $failure = $_.Exception.Message
            }
        }

        if ($attempt -eq 2) {
            throw "Rota Platform did not become ready after recovery: $failure"
        }

        Write-Warning (
            "Rota Platform did not start cleanly: $failure " +
            "Removing stale containers without deleting volumes, then retrying once."
        )
        & docker @cleanupArguments
        if ($LASTEXITCODE -ne 0) {
            throw "Docker Compose recovery cleanup failed."
        }
        Start-Sleep -Seconds 3
    }
}

Push-Location $repoRoot
try {
    & (Join-Path $PSScriptRoot "ensure-docker-engine.ps1")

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

    Invoke-ComposeStartup `
        -Arguments $composeArguments `
        -EnvironmentFile $envFile `
        -ReadinessScript (Join-Path $PSScriptRoot "verify-platform-readiness.ps1")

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
