[CmdletBinding()]
param(
    [string]$RotaChatUrl = "http://127.0.0.1:5173",
    [string]$RotaTakipUrl = "http://127.0.0.1:5174",
    [ValidateRange(5, 180)]
    [int]$TimeoutSeconds = 45
)

$ErrorActionPreference = "Stop"

function Wait-ForHttpResponse {
    param(
        [Parameter(Mandatory)][string]$Name,
        [Parameter(Mandatory)][string]$Url,
        [scriptblock]$Validate = { param($Response) $Response.StatusCode -eq 200 }
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    $lastError = $null
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest `
                -Uri $Url `
                -UseBasicParsing `
                -TimeoutSec 5
            if (& $Validate $response) {
                Write-Host "PASS $Name" -ForegroundColor Green
                return
            }
            $lastError = "Unexpected response from $Url"
        } catch {
            $lastError = $_.Exception.Message
        }
        Start-Sleep -Seconds 2
    }

    throw "$Name did not become ready: $lastError"
}

$chatBase = $RotaChatUrl.TrimEnd("/")
$trackingBase = $RotaTakipUrl.TrimEnd("/")

Wait-ForHttpResponse -Name "RotaChat frontend" -Url "$chatBase/healthz"
Wait-ForHttpResponse -Name "RotaChat API proxy" -Url "$chatBase/api/health"
Wait-ForHttpResponse -Name "RotaChat Socket.IO proxy" `
    -Url "$chatBase/socket.io/?EIO=4&transport=polling" `
    -Validate {
        param($Response)
        $Response.StatusCode -eq 200 -and $Response.Content -match '^0\{'
    }
Wait-ForHttpResponse -Name "RotaTakip frontend" -Url "$trackingBase/healthz"
Wait-ForHttpResponse -Name "RotaTakip API proxy" -Url "$trackingBase/api/health"

Write-Host "Rota Platform readiness checks passed." -ForegroundColor Green
