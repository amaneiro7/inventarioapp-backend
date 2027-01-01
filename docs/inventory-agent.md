# Agente Liviano de Inventario (Windows / PowerShell)

Script liviano sin dependencias externas ([sync-inventory-agent.ps1](../scripts/agent/sync-inventory-agent.ps1)) que recolecta datos básicos de equipos Windows y los reporta al endpoint M2M:

`POST /api/v1/internal/inventory/sync` (cabecera `X-Internal-Key`)

Compatible con **Windows PowerShell 5.1+** y **PowerShell 7+**.

## 1. Qué datos envía y qué actualiza hoy el backend

| Campo JSON                                    | Origen en Windows                                                  | ¿Actualiza en BD (`DeviceAgentSync`)?                  |
| --------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------ |
| `serial`                                      | `Win32_BIOS.SerialNumber` (fallback `Win32_ComputerSystemProduct`) | Identificador principal                                |
| `computerName`                                | `$env:COMPUTERNAME`                                                | Sí (y fallback de búsqueda)                            |
| `ipAddress`                                   | NIC física activa con gateway (sin APIPA/virtuales)                | Sí                                                     |
| `macAddress`                                  | MAC de la NIC activa (en mayúsculas)                               | Sí                                                     |
| `ramGb`                                       | `Win32_ComputerSystem.TotalPhysicalMemory` redondeado a GB         | Sí (`memoryRamCapacity`)                               |
| `loggedUser`                                  | Usuario interactivo sin `DOMINIO\` (ignora `SYSTEM`)               | Sí (`employeeId`, si el empleado existe y está activo) |
| `osName`, `osVersion`, `osBuild`, `processor` | `Win32_OperatingSystem`, `Win32_Processor`                         | Reservados en payload para uso futuro                  |

Si el equipo no existe en el inventario, el endpoint responde `action: "unregistered"` sin crearlo automáticamente.

## 2. Prueba local sin enviar datos (`-DryRun`)

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\agent\sync-inventory-agent.ps1 -DryRun
```

## 3. Prueba real contra el backend

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\agent\sync-inventory-agent.ps1 `
  -ApiUrl "https://srvdocker.corp.bnc.com/api/v1/internal/inventory/sync" `
  -InternalKey "TU_INTERNAL_SHARED_SECRET" `
  -LogPath "C:\ProgramData\InventarioAgent\sync.log"
```

Si en laboratorio usas un certificado autofirmado no confiable todavía, agrega `-AllowInsecureTls` (no recomendado en producción).

## 4. Despliegue por Tarea Programada o GPO (Windows)

### Opción A — Programador de Tareas en un equipo piloto

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "C:\ProgramData\InventarioAgent\sync-inventory-agent.ps1" -ApiUrl "https://srvdocker.corp.bnc.com/api/v1/internal/inventory/sync" -InternalKey "TU_INTERNAL_SHARED_SECRET" -LogPath "C:\ProgramData\InventarioAgent\sync.log"'

$triggers = @(
  (New-ScheduledTaskTrigger -AtStartup),
  (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 6))
)

$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName "InventarioSyncAgent" -Action $action -Trigger $triggers -Principal $principal -Force
```

### Opción B — GPO de Active Directory (masivo)

1. Copiar `sync-inventory-agent.ps1` a una carpeta de solo lectura en `SYSVOL` o recurso compartido de red (ej. `\\corp\netlogon\inventario\sync-inventory-agent.ps1`).
2. En **Group Policy Management** → **Computer Configuration** → **Preferences** → **Control Panel Settings** → **Scheduled Tasks** → **Immediate Task / Scheduled Task**.
3. Ejecutar como `NT AUTHORITY\SYSTEM`, cada 6 horas y al iniciar el equipo, usando variables de entorno de equipo (`INVENTORY_AGENT_URL`, `INVENTORY_AGENT_KEY`) si no deseas poner el token en la línea de comandos.

> [!IMPORTANT]
> Resguarda el script y el archivo de configuración/ACL para que usuarios estándar no puedan leer `INTERNAL_SHARED_SECRET` (permisos solo a `SYSTEM` y `Administrators`). Como `X-Internal-Key` da acceso a `/api/v1/internal/*`, conviene rotarlo si un equipo con acceso de administrador local es comprometido (o crear en el futuro una clave exclusiva solo para `/inventory/sync`).
