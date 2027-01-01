<#
.SYNOPSIS
    Agente liviano de inventario para Windows (PowerShell 5.1+ / PowerShell 7+).

.DESCRIPTION
    Recolecta los datos actuales del equipo (serial, hostname, IPv4, MAC, RAM, usuario conectado,
    sistema operativo y procesador) y los envía al endpoint M2M:
      POST /api/v1/internal/inventory/sync
    protegido con la cabecera X-Internal-Key.

.EXAMPLE
    # Probar localmente sin enviar nada:
    powershell -ExecutionPolicy Bypass -File .\scripts\agent\sync-inventory-agent.ps1 -DryRun

.EXAMPLE
    # Envío real a producción:
    powershell -ExecutionPolicy Bypass -File .\scripts\agent\sync-inventory-agent.ps1 `
      -ApiUrl "https://srvdocker.corp.bnc.com/api/v1/internal/inventory/sync" `
      -InternalKey "TU_INTERNAL_SHARED_SECRET"
#>
[CmdletBinding()]
param(
    [string]$ApiUrl = $env:INVENTORY_AGENT_URL,
    [string]$InternalKey = $env:INVENTORY_AGENT_KEY,
    [int]$TimeoutSeconds = 15,
    [switch]$DryRun,
    [switch]$AllowInsecureTls,
    [string]$LogPath = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-AgentLog {
    param([string]$Message, [string]$Level = "INFO")
    $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    $line = "[$timestamp] [$Level] $Message"
    Write-Output $line
    if ($LogPath) {
        try {
            $logDir = Split-Path -Path $LogPath -Parent
            if ($logDir -and -not (Test-Path -LiteralPath $logDir)) {
                New-Item -ItemType Directory -Path $logDir -Force | Out-Null
            }
            Add-Content -LiteralPath $LogPath -Value $line -Encoding UTF8
        } catch {
            # No interrumpir el agente si falla el log local
        }
    }
}

function Get-CleanSerial {
    $invalidPlaceholders = @(
        "", "To be filled by O.E.M.", "System Serial Number", "Default string",
        "None", "N/A", "0", "0123456789", "FFFFFFFF"
    )
    $candidates = @()
    try {
        $bios = Get-CimInstance -ClassName Win32_BIOS -ErrorAction Stop
        if ($bios.SerialNumber) { $candidates += [string]$bios.SerialNumber }
    } catch {}
    try {
        $prod = Get-CimInstance -ClassName Win32_ComputerSystemProduct -ErrorAction Stop
        if ($prod.IdentifyingNumber) { $candidates += [string]$prod.IdentifyingNumber }
    } catch {}

    foreach ($raw in $candidates) {
        $trimmed = $raw.Trim()
        if ($trimmed -and ($invalidPlaceholders -notcontains $trimmed)) {
            return $trimmed
        }
    }
    return ""
}

function Get-PrimaryNetworkAdapter {
    try {
        $configs = Get-CimInstance -ClassName Win32_NetworkAdapterConfiguration -Filter "IPEnabled = TRUE" -ErrorAction Stop
    } catch {
        return $null
    }

    $virtualPattern = "virtual|vmware|virtualbox|hyper-v|vethernet|tap|tun|loopback|bluetooth|teredo|wsl"
    $candidates = @()

    foreach ($cfg in $configs) {
        if (-not $cfg.IPAddress) { continue }
        $ipv4List = @($cfg.IPAddress | Where-Object { $_ -match '^\d{1,3}(\.\d{1,3}){3}$' -and $_ -notlike '127.*' -and $_ -notlike '169.254.*' })
        if ($ipv4List.Count -eq 0) { continue }

        $desc = [string]$cfg.Description
        $isVirtual = $desc -match $virtualPattern
        $hasGateway = ($null -ne $cfg.DefaultIPGateway) -and (@($cfg.DefaultIPGateway).Count -gt 0)
        $score = 0
        if (-not $isVirtual) { $score += 10 }
        if ($hasGateway) { $score += 5 }

        $candidates += [PSCustomObject]@{
            Score      = $score
            IpAddress  = $ipv4List[0]
            MacAddress = if ($cfg.MACAddress) { ([string]$cfg.MACAddress).Trim().ToUpper() } else { $null }
            Adapter    = $desc
        }
    }

    if ($candidates.Count -eq 0) { return $null }
    return ($candidates | Sort-Object -Property Score -Descending | Select-Object -First 1)
}

function Get-InteractiveUserName {
    $ignoredUsers = @("SYSTEM", "LOCAL SERVICE", "NETWORK SERVICE", "DWM-1", "UMFD-0", "")
    try {
        $cs = Get-CimInstance -ClassName Win32_ComputerSystem -ErrorAction Stop
        $rawUser = [string]$cs.UserName
        if ($rawUser) {
            $clean = if ($rawUser.Contains("\")) { $rawUser.Split("\")[-1] } else { $rawUser }
            $clean = $clean.Trim().ToLower()
            if ($clean -and ($ignoredUsers -notcontains $clean.ToUpper())) {
                return $clean
            }
        }
    } catch {}
    return $null
}

# Recolección de datos del equipo
$serial = Get-CleanSerial
$computerName = [string]$env:COMPUTERNAME
if (-not $serial -and -not $computerName) {
    Write-AgentLog "No se pudo obtener serial ni computerName del equipo." "ERROR"
    exit 1
}

$net = Get-PrimaryNetworkAdapter
$ramGb = $null
try {
    $cs = Get-CimInstance -ClassName Win32_ComputerSystem -ErrorAction Stop
    if ($cs.TotalPhysicalMemory) {
        $ramGb = [int][Math]::Round(([double]$cs.TotalPhysicalMemory / 1GB))
    }
} catch {}

$osName = $null
$osVersion = $null
$osBuild = $null
try {
    $os = Get-CimInstance -ClassName Win32_OperatingSystem -ErrorAction Stop
    $osName = if ($os.Caption) { ([string]$os.Caption).Trim() } else { $null }
    $osVersion = if ($os.Version) { ([string]$os.Version).Trim() } else { $null }
    $osBuild = if ($os.BuildNumber) { ([string]$os.BuildNumber).Trim() } else { $null }
} catch {}

$processor = $null
try {
    $cpu = Get-CimInstance -ClassName Win32_Processor -ErrorAction Stop | Select-Object -First 1
    if ($cpu.Name) { $processor = ([string]$cpu.Name).Trim() }
} catch {}

$loggedUser = Get-InteractiveUserName

$payload = [ordered]@{
    serial       = if ($serial) { $serial } else { $computerName }
    computerName = $computerName
}
if ($net) {
    $payload.ipAddress = $net.IpAddress
    if ($net.MacAddress) { $payload.macAddress = $net.MacAddress }
}
if ($null -ne $ramGb -and $ramGb -gt 0) { $payload.ramGb = $ramGb }
if ($loggedUser) { $payload.loggedUser = $loggedUser }
if ($osName) { $payload.osName = $osName }
if ($osVersion) { $payload.osVersion = $osVersion }
if ($osBuild) { $payload.osBuild = $osBuild }
if ($processor) { $payload.processor = $processor }

$jsonBody = $payload | ConvertTo-Json -Depth 3

if ($DryRun) {
    Write-AgentLog "Modo DryRun activo. Payload generado (no enviado):"
    Write-Output $jsonBody
    exit 0
}

if (-not $ApiUrl -or -not $InternalKey) {
    Write-AgentLog "Debe indicar -ApiUrl y -InternalKey (o variables INVENTORY_AGENT_URL e INVENTORY_AGENT_KEY)." "ERROR"
    exit 1
}

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    if ($AllowInsecureTls) {
        if ($PSVersionTable.PSVersion.Major -ge 6) {
            $response = Invoke-RestMethod -Uri $ApiUrl -Method Post -Headers @{ "X-Internal-Key" = $InternalKey } -ContentType "application/json; charset=utf-8" -Body $jsonBody -TimeoutSec $TimeoutSeconds -SkipCertificateCheck
        } else {
            [System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }
            $response = Invoke-RestMethod -Uri $ApiUrl -Method Post -Headers @{ "X-Internal-Key" = $InternalKey } -ContentType "application/json; charset=utf-8" -Body $jsonBody -TimeoutSec $TimeoutSeconds
        }
    } else {
        $response = Invoke-RestMethod -Uri $ApiUrl -Method Post -Headers @{ "X-Internal-Key" = $InternalKey } -ContentType "application/json; charset=utf-8" -Body $jsonBody -TimeoutSec $TimeoutSeconds
    }

    $fields = if ($response.updatedFields -and @($response.updatedFields).Count -gt 0) { ($response.updatedFields -join ", ") } else { "ninguno" }
    Write-AgentLog "Sync OK | matched=$($response.matched) | action=$($response.action) | updatedFields=[$fields] | msg=$($response.message)"
    exit 0
} catch {
    Write-AgentLog "Fallo al sincronizar con $ApiUrl : $($_.Exception.Message)" "ERROR"
    exit 2
}
