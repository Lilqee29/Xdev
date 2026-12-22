<#
.SYNOPSIS
Guided USB-to-WSL iPhone setup script for XDev with logging, revert, and drop-detection timer.
#>
param(
    [string]$BusId,
    [switch]$Revert,
    [int]$WatchSeconds = 5,
    [string]$LogFile = "$env:TEMP\xdev-usb-setup.log"
)

$ErrorActionPreference = 'Continue'
$script:Logs = New-Object System.Collections.Generic.List[string]

function Write-Log {
    param([string]$Message)
    $stamp = (Get-Date).ToString('HH:mm:ss')
    $line = "[$stamp] $Message"
    $script:Logs.Add($line)
    Write-Host $line
    Add-Content -Path $LogFile -Value $line -ErrorAction SilentlyContinue
}

function Copy-LogsToClipboard {
    try {
        $script:Logs -join "`r`n" | Set-Clipboard
        Write-Host "`nLogs copied to clipboard (and saved to $LogFile)." -ForegroundColor Cyan
    } catch {
        Write-Host "`nLogs saved to $LogFile." -ForegroundColor Cyan
    }
}

function Get-UsbipdDevices {
    $raw = & usbipd list 2>&1
    $devices = @()
    foreach ($line in $raw) {
        if ($line -match '^\s*(\d+-\d+)\s+([0-9a-fA-F]{4}:[0-9a-fA-F]{4})\s+(.+?)\s+(Not shared|Shared|Attached)\s*$') {
            $devices += [PSCustomObject]@{
                BusId  = $matches[1]
                VidPid = $matches[2]
                Name   = $matches[3].Trim()
                State  = $matches[4]
            }
        }
    }
    return ,$devices
}

function Select-Phone {
    $devices = Get-UsbipdDevices
    $iphones = @($devices | Where-Object { $_.VidPid -like '05ac:*' -or $_.Name -match 'iPhone|Apple' })
    if ($iphones.Count -eq 0) {
        Write-Log "No connected iPhone found in 'usbipd list'. Plug in your iPhone, unlock it, and tap Trust."
        return $null
    }
    if ($iphones.Count -eq 1) {
        $pick = $iphones[0]
        Write-Log "Detected phone: $($pick.Name) (BUSID=$($pick.BusId), State=$($pick.State))"
        return $pick
    }
    Write-Host "`nMultiple Apple devices detected:"
    for ($i = 0; $i -lt $iphones.Count; $i++) {
        $d = $iphones[$i]
        Write-Host "  [$($i + 1)] $($d.Name) - BUSID $($d.BusId) ($($d.State))"
    }
    $choice = Read-Host "Select device number (1-$($iphones.Count))"
    $idx = 0
    if ([int]::TryParse($choice, [ref]$idx) -and $idx -ge 1 -and $idx -le $iphones.Count) {
        return $iphones[$idx - 1]
    }
    Write-Log "Invalid selection."
    return $null
}

function Invoke-Revert {
    param([string]$TargetBusId)
    Write-Log "Reverting USB attachment for BUSID $TargetBusId..."
    $out = & usbipd detach --busid $TargetBusId 2>&1
    foreach ($l in $out) { Write-Log "usbipd detach: $l" }
    Write-Log "Revert complete (exit $LASTEXITCODE)."
}

Write-Log "=== XDev USB Setup Started ==="

if (-not (Get-Command usbipd -ErrorAction SilentlyContinue)) {
    Write-Log "ERROR: 'usbipd' is not installed. Install usbipd-win from https://github.com/dorssel/usbipd-win/releases"
    Copy-LogsToClipboard
    exit 1
}

if ($Revert) {
    if (-not $BusId) {
        $phone = Select-Phone
        if ($phone) { $BusId = $phone.BusId }
    }
    if ($BusId) { Invoke-Revert -TargetBusId $BusId }
    Copy-LogsToClipboard
    exit 0
}

$selected = if ($BusId) {
    (Get-UsbipdDevices | Where-Object { $_.BusId -eq $BusId } | Select-Object -First 1)
} else {
    Select-Phone
}

if (-not $selected) {
    Copy-LogsToClipboard
    exit 1
}

$targetBusId = $selected.BusId

if ($selected.State -eq 'Not shared') {
    Write-Log "Device is 'Not shared'. Attempting 'usbipd bind --busid $targetBusId' (may require Administrator)..."
    $bindOut = & usbipd bind --busid $targetBusId 2>&1
    foreach ($l in $bindOut) { Write-Log "usbipd bind: $l" }
    if ($LASTEXITCODE -ne 0) {
        Write-Log "ERROR: Bind failed. Re-run PowerShell as Administrator once and execute: usbipd bind --busid $targetBusId"
        Copy-LogsToClipboard
        exit 1
    }
}

if ($selected.State -ne 'Attached') {
    Write-Log "Attaching BUSID $targetBusId to WSL..."
    $attachOut = & usbipd attach --wsl --busid $targetBusId 2>&1
    foreach ($l in $attachOut) { Write-Log "usbipd attach: $l" }
    if ($LASTEXITCODE -ne 0) {
        Write-Log "ERROR: Attach failed (exit $LASTEXITCODE)."
        Copy-LogsToClipboard
        exit 1
    }
} else {
    Write-Log "BUSID $targetBusId is already Attached to WSL."
}

Start-Sleep -Seconds 1
Write-Log "Verifying USB device inside WSL (lsusb + usbmuxd)..."
$lsusbOut = & wsl.exe --exec lsusb 2>&1
foreach ($l in $lsusbOut) { Write-Log "wsl lsusb: $l" }
$muxOut = & wsl.exe --exec pgrep -a usbmuxd 2>&1
if ($LASTEXITCODE -eq 0) {
    foreach ($l in $muxOut) { Write-Log "wsl usbmuxd: $l" }
} else {
    Write-Log "WARNING: usbmuxd not running in WSL yet. Run 'sudo systemctl start usbmuxd' or 'sudo usbmuxd' in WSL if xtool cannot see the device."
}

if ($WatchSeconds -gt 0) {
    Write-Log "Watching USB connection every ${WatchSeconds}s (Ctrl+C to stop, or type 'r' + Enter to revert)..."
    while ($true) {
        Start-Sleep -Seconds $WatchSeconds
        $current = Get-UsbipdDevices | Where-Object { $_.BusId -eq $targetBusId } | Select-Object -First 1
        if (-not $current -or $current.State -ne 'Attached') {
            $stateText = if ($current) { $current.State } else { 'Disconnected' }
            Write-Log "ALERT: USB connection dropped (state: $stateText). Run again to re-attach or pass -Revert."
            break
        }
        if ([Console]::KeyAvailable) {
            $key = [Console]::ReadKey($true)
            if ($key.KeyChar -eq 'r' -or $key.KeyChar -eq 'R') {
                Invoke-Revert -TargetBusId $targetBusId
                break
            }
        }
    }
}

Copy-LogsToClipboard
