<#
.SYNOPSIS
    Sincroniza la carpeta de respaldos hacia un NAS o recurso compartido SMB/UNC usando robocopy.
.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\scripts\backup\sync-offsite.ps1 `
      -SourceDir "C:\ruta\inventario\backend\backups" `
      -DestinationUnc "\\NAS\Backups\Inventario" `
      -LogFile "C:\ruta\inventario\backend\logs_data\sync-offsite.log"
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$SourceDir,

    [Parameter(Mandatory = $true)]
    [string]$DestinationUnc,

    [string]$LogFile = (Join-Path -Path $PSScriptRoot -ChildPath 'sync-offsite.log')
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $SourceDir)) {
    throw "La carpeta origen no existe: $SourceDir"
}

$logDir = Split-Path -Path $LogFile -Parent
if ($logDir -and -not (Test-Path -LiteralPath $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
Add-Content -Path $LogFile -Value "[$timestamp] Iniciando sincronización: $SourceDir -> $DestinationUnc"

$robocopyArgs = @(
    $SourceDir,
    $DestinationUnc,
    '/MIR',
    '/R:3',
    '/W:10',
    '/Z',
    '/FFT',
    '/NP',
    "/LOG+:$LogFile"
)

& robocopy @robocopyArgs
$exitCode = $LASTEXITCODE

# En robocopy los códigos 0..7 indican éxito (0=sin cambios, 1=copiados, etc.); >=8 indica error.
$endTimestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
if ($exitCode -ge 8) {
    Add-Content -Path $LogFile -Value "[$endTimestamp] ERROR: robocopy terminó con código $exitCode"
    exit $exitCode
}

Add-Content -Path $LogFile -Value "[$endTimestamp] Sincronización completada correctamente (robocopy exit code: $exitCode)."
exit 0
