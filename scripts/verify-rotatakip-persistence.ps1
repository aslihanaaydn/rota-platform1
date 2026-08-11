param(
    [string]$EnvFile = $env:ROTAPLATFORM_ENV_FILE
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$localEnvFile = Join-Path $repoRoot ".env"
$sharedDevEnvFile = Join-Path $repoRoot ".env.docker.dev"
$envPath = if ($EnvFile) {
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
if (-not (Test-Path -LiteralPath $envPath)) {
    throw "Environment file was not found: $envPath"
}

$databaseSetting = Get-Content -LiteralPath $envPath | Where-Object {
    $_ -match '^DATABASE_URL=(.+)$'
} | Select-Object -First 1
if (-not $databaseSetting -or $databaseSetting -notmatch '^DATABASE_URL=(.+)$') {
    throw "DATABASE_URL is missing from $envPath"
}
$hostDatabaseUrl = $matches[1].Trim() -replace '@postgres:5432', '@127.0.0.1:5432'

Push-Location $repoRoot
$wasRunning = $false
$testExitCode = 1
$originalDatabaseUrl = $env:DATABASE_URL
$originalPersistenceFlag = $env:ROTATAKIP_PERSISTENCE_TEST
try {
    docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Engine is not running. Start Docker Desktop and try again."
    }

    $runningServices = @(docker compose --env-file $envPath ps --status running --services)
    if ($LASTEXITCODE -ne 0) {
        throw "Could not inspect the Docker Compose stack."
    }
    $wasRunning = $runningServices -contains 'rotatakip-api'
    if ($wasRunning) {
        docker compose --env-file $envPath stop rotatakip-api
        if ($LASTEXITCODE -ne 0) {
            throw "Could not stop the RotaTakip API worker for the isolated test."
        }
    }

    docker compose --env-file $envPath run --rm migrate
    if ($LASTEXITCODE -ne 0) {
        throw "Could not apply database migrations before the persistence test."
    }
    $env:DATABASE_URL = $hostDatabaseUrl
    $env:ROTATAKIP_PERSISTENCE_TEST = 'true'
    & npm.cmd --workspace rotatakip-api test -- --runInBand persistence.integration.spec.ts
    $testExitCode = $LASTEXITCODE
}
finally {
    if ($null -eq $originalDatabaseUrl) {
        Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    } else {
        $env:DATABASE_URL = $originalDatabaseUrl
    }
    if ($null -eq $originalPersistenceFlag) {
        Remove-Item Env:ROTATAKIP_PERSISTENCE_TEST -ErrorAction SilentlyContinue
    } else {
        $env:ROTATAKIP_PERSISTENCE_TEST = $originalPersistenceFlag
    }

    if ($wasRunning) {
        docker compose --env-file $envPath up -d --wait --wait-timeout 120 rotatakip-api
        if ($LASTEXITCODE -ne 0) {
            Write-Error "Persistence test finished, but RotaTakip API could not be restarted."
        }
    }
    Pop-Location
}

if ($testExitCode -ne 0) {
    throw "RotaTakip persistence test failed with exit code $testExitCode."
}
