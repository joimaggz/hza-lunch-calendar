param(
  [int]$Port = 3000,
  [string]$HostName = "+"
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dataDir = Join-Path $root "data"
$backupDir = Join-Path $dataDir "backups"
$statePath = Join-Path $dataDir "state.json"
$weeklyResultsPath = Join-Path $dataDir "weekly-results.json"
$logPath = Join-Path $dataDir "server.log"
$maxChangeLogEntries = 20
$maxChangeLogTextLength = 240

if (-not (Test-Path $dataDir)) {
  New-Item -ItemType Directory -Path $dataDir | Out-Null
}

if (-not (Test-Path $backupDir)) {
  New-Item -ItemType Directory -Path $backupDir | Out-Null
}

function Ensure-StoragePaths {
  if (-not (Test-Path $dataDir)) {
    New-Item -ItemType Directory -Path $dataDir | Out-Null
  }

  if (-not (Test-Path $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir | Out-Null
  }

  if (-not (Test-Path $weeklyResultsPath)) {
    Set-Content -Path $weeklyResultsPath -Value "[]" -Encoding UTF8
  }
}

function New-DefaultState {
  return @{
    assignments = @{}
    changeLog = @()
    weekAvailability = @{}
    weekAssignmentBackups = @{}
  }
}

function ConvertTo-Hashtable($value) {
  if ($null -eq $value) {
    return $null
  }

  if (
    $value -is [string] -or
    $value -is [char] -or
    $value -is [bool] -or
    $value -is [byte] -or
    $value -is [int16] -or
    $value -is [int32] -or
    $value -is [int64] -or
    $value -is [decimal] -or
    $value -is [double] -or
    $value -is [single] -or
    $value -is [datetime]
  ) {
    return $value
  }

  if ($value -is [System.Collections.IDictionary]) {
    $table = @{}
    foreach ($key in $value.Keys) {
      $table[$key] = ConvertTo-Hashtable $value[$key]
    }
    return $table
  }

  if ($value -is [System.Collections.IEnumerable] -and -not ($value -is [string])) {
    $items = @()
    foreach ($item in $value) {
      $items += ,(ConvertTo-Hashtable $item)
    }
    return $items
  }

  if ($value.PSObject -and $value.PSObject.Properties.Count -gt 0) {
    $table = @{}
    foreach ($property in $value.PSObject.Properties) {
      $table[$property.Name] = ConvertTo-Hashtable $property.Value
    }
    return $table
  }

  return $value
}

function ConvertTo-SafeLogText($value) {
  if ($null -eq $value) {
    return ""
  }

  $text = [string]$value
  $text = ($text -replace '\s+', ' ').Trim()

  if ($text.Length -gt $maxChangeLogTextLength) {
    return $text.Substring(0, $maxChangeLogTextLength - 1) + "..."
  }

  return $text
}

function Get-SafeChangeLog($changeLog) {
  if ($null -eq $changeLog -or -not ($changeLog -is [System.Collections.IEnumerable])) {
    return @()
  }

  $entries = @()
  foreach ($entry in @($changeLog)) {
    if ($null -eq $entry) {
      continue
    }

    $title = ConvertTo-SafeLogText $entry.title
    $detail = ConvertTo-SafeLogText $entry.detail
    $time = ConvertTo-SafeLogText $entry.time

    if ([string]::IsNullOrWhiteSpace($title) -or [string]::IsNullOrWhiteSpace($detail) -or [string]::IsNullOrWhiteSpace($time)) {
      continue
    }

    $entries += @{
      title = $title
      detail = $detail
      time = $time
    }
  }

  if ($entries.Count -gt $maxChangeLogEntries) {
    return @($entries | Select-Object -Last $maxChangeLogEntries)
  }

  return $entries
}

function Read-State {
  if (-not (Test-Path $statePath)) {
    Write-State (New-DefaultState)
  }

  try {
    $state = ConvertTo-Hashtable (Get-Content $statePath -Raw | ConvertFrom-Json)
    if ($null -eq $state -or -not $state.ContainsKey("assignments") -or -not $state.ContainsKey("changeLog")) {
      throw "Invalid state structure."
    }
    if (-not $state.ContainsKey("weekAvailability")) {
      $state.weekAvailability = @{}
    }
    if (-not $state.ContainsKey("weekAssignmentBackups")) {
      $state.weekAssignmentBackups = @{}
    }
    $state.changeLog = Get-SafeChangeLog $state.changeLog
    return $state
  } catch {
    $defaultState = New-DefaultState
    Write-State $defaultState
    return $defaultState
  }
}

function Write-State([hashtable]$state) {
  Ensure-StoragePaths
  $json = $state | ConvertTo-Json -Depth 8
  Set-Content -Path $statePath -Value $json -Encoding UTF8
}

function Read-WeeklyResults {
  if (-not (Test-Path $weeklyResultsPath)) {
    Set-Content -Path $weeklyResultsPath -Value "[]" -Encoding UTF8
  }

  try {
    $raw = Get-Content $weeklyResultsPath -Raw | ConvertFrom-Json
    if ($raw -is [System.Collections.IEnumerable]) {
      return @($raw)
    }
  } catch {
  }

  Set-Content -Path $weeklyResultsPath -Value "[]" -Encoding UTF8
  return @()
}

function Write-WeeklyResults($entries) {
  Ensure-StoragePaths
  $json = @($entries) | ConvertTo-Json -Depth 8
  Set-Content -Path $weeklyResultsPath -Value $json -Encoding UTF8
}

function Get-MondayKey([datetime]$date) {
  $copy = $date.Date
  $day = [int]$copy.DayOfWeek
  $delta = if ($day -eq 0) { -6 } else { 1 - $day }
  return $copy.AddDays($delta).ToString("yyyy-MM-dd")
}

function Get-WeekDatesFromKey([string]$weekKey) {
  $start = [datetime]::ParseExact($weekKey, "yyyy-MM-dd", $null)
  $dates = @()
  for ($index = 0; $index -lt 5; $index += 1) {
    $dates += $start.AddDays($index).ToString("yyyy-MM-dd")
  }
  return $dates
}

function Save-WeeklySnapshot([hashtable]$state, [string]$label) {
  if ($label -notlike "pre-rollover-*") {
    return $null
  }

  $currentWeekKey = Get-MondayKey (Get-Date)
  $weekKeys = $state.assignments.Keys | ForEach-Object { Get-MondayKey ([datetime]$_) } | Sort-Object -Unique
  $staleWeekKeys = @($weekKeys | Where-Object { $_ -lt $currentWeekKey } | Sort-Object)
  if ($staleWeekKeys.Count -eq 0) {
    return $null
  }

  $targetWeekKey = $staleWeekKeys[0]
  $existingEntries = Read-WeeklyResults
  if (@($existingEntries | Where-Object { $_.weekKey -eq $targetWeekKey }).Count -gt 0) {
    return $null
  }

  $weekDates = Get-WeekDatesFromKey $targetWeekKey
  $assignments = @()
  $tally = @{}

  foreach ($dateKey in $weekDates) {
    $employeeId = $state.assignments[$dateKey]
    if ($employeeId) {
      $assignments += @{
        date = $dateKey
        employeeId = $employeeId
      }

      if (-not $tally.ContainsKey($employeeId)) {
        $tally[$employeeId] = 0
      }
      $tally[$employeeId] += 1
    }
  }

  $entry = @{
    weekKey = $targetWeekKey
    capturedAt = (Get-Date).ToString("s")
    assignments = $assignments
    tally = $tally
  }

  $existingEntries += $entry
  Write-WeeklyResults $existingEntries
  return $entry
}

function New-BackupFileName([string]$label) {
  $safeLabel = if ([string]::IsNullOrWhiteSpace($label)) { "manual" } else { ($label -replace '[^a-zA-Z0-9_-]', '-') }
  $stamp = Get-Date -Format "yyyy-MM-dd-HHmmss"
  return "state-backup-$stamp-$safeLabel.json"
}

function Write-Backup([string]$label) {
  Ensure-StoragePaths

  if (-not (Test-Path $statePath)) {
    Write-State (New-DefaultState)
  }

  $fileName = New-BackupFileName $label
  $targetPath = Join-Path $backupDir $fileName
  Copy-Item -Path $statePath -Destination $targetPath -Force
  return @{
    fileName = $fileName
    path = $targetPath
  }
}

function Write-ServerLog([string]$message) {
  try {
    Ensure-StoragePaths
    $line = "$(Get-Date -Format s) $message"
    Add-Content -Path $logPath -Value $line -Encoding UTF8
  } catch {
  }
}

function Invoke-RolloverBackupMaintenance {
  $state = Read-State
  $currentWeekKey = Get-MondayKey (Get-Date)
  $assignmentDates = @($state.assignments.Keys)
  $staleDates = @($assignmentDates | Where-Object { $_ -lt $currentWeekKey } | Sort-Object)

  if ($staleDates.Count -eq 0) {
    return $null
  }

  $label = "pre-rollover-$currentWeekKey"
  $existingBackup = Get-ChildItem -Path $backupDir -Filter "*$label.json" -ErrorAction SilentlyContinue | Select-Object -First 1
  $snapshot = $null
  $backup = $null

  if (-not $existingBackup) {
    $backup = Write-Backup $label
    Write-ServerLog ("Created automatic rollover backup " + $backup.fileName)
  }

  try {
    $snapshot = Save-WeeklySnapshot $state $label
    if ($snapshot) {
      Write-ServerLog ("Saved weekly snapshot for " + $snapshot.weekKey)
    }
  } catch {
    Write-ServerLog ("Weekly snapshot maintenance failed: " + $_.Exception.Message)
  }

  return @{
    backup = $backup
    snapshot = $snapshot
  }
}

function Write-JsonResponse($context, $statusCode, $payload) {
  $json = $payload | ConvertTo-Json -Depth 8
  $buffer = [System.Text.Encoding]::UTF8.GetBytes($json)
  $context.Response.StatusCode = $statusCode
  $context.Response.ContentType = "application/json; charset=utf-8"
  $context.Response.ContentLength64 = $buffer.Length
  $context.Response.OutputStream.Write($buffer, 0, $buffer.Length)
  $context.Response.OutputStream.Close()
}

function Write-TextResponse($context, $statusCode, $text) {
  $buffer = [System.Text.Encoding]::UTF8.GetBytes($text)
  $context.Response.StatusCode = $statusCode
  $context.Response.ContentType = "text/plain; charset=utf-8"
  $context.Response.ContentLength64 = $buffer.Length
  $context.Response.OutputStream.Write($buffer, 0, $buffer.Length)
  $context.Response.OutputStream.Close()
}

function Try-WriteErrorResponse($context, $statusCode, $text) {
  try {
    Write-TextResponse $context $statusCode $text
  } catch {
    Write-ServerLog ("Could not write error response: " + $_.Exception.Message)
  }
}

function Get-ContentType($path) {
  switch ([System.IO.Path]::GetExtension($path).ToLowerInvariant()) {
    ".html" { "text/html; charset=utf-8" }
    ".css" { "text/css; charset=utf-8" }
    ".js" { "application/javascript; charset=utf-8" }
    ".json" { "application/json; charset=utf-8" }
    ".png" { "image/png" }
    ".jpg" { "image/jpeg" }
    ".jpeg" { "image/jpeg" }
    ".svg" { "image/svg+xml" }
    default { "application/octet-stream" }
  }
}

function Get-SafeFilePath($requestPath) {
  $relativePath = if ($requestPath -eq "/") { "index.html" } else { $requestPath.TrimStart("/") }
  $candidate = [System.IO.Path]::GetFullPath((Join-Path $root ($relativePath -replace "/", "\")))
  $rootPath = [System.IO.Path]::GetFullPath($root)

  if (-not $candidate.StartsWith($rootPath, [System.StringComparison]::OrdinalIgnoreCase)) {
    return $null
  }

  return $candidate
}

function Get-NetworkAddresses {
  $addresses = @()

  try {
    $interfaces = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
      Where-Object {
        $_.OperationalStatus -eq [System.Net.NetworkInformation.OperationalStatus]::Up -and
        $_.NetworkInterfaceType -ne [System.Net.NetworkInformation.NetworkInterfaceType]::Loopback
      }

    foreach ($interface in $interfaces) {
      foreach ($unicastAddress in $interface.GetIPProperties().UnicastAddresses) {
        $address = $unicastAddress.Address
        if ($address.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
          continue
        }

        $ip = $address.ToString()
        if ($ip.StartsWith("127.") -or $ip.StartsWith("169.254.")) {
          continue
        }

        $addresses += $ip
      }
    }
  } catch {
    return @()
  }

  $uniqueAddresses = $addresses | Select-Object -Unique
  return $uniqueAddresses | Sort-Object {
    if ($_ -like '192.168.*') { return 0 }
    if ($_ -like '10.*') { return 1 }
    if ($_ -match '^172\.(1[6-9]|2[0-9]|3[0-1])\.') { return 2 }
    return 3
  }, { $_ }
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://$HostName`:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

$networkAddresses = Get-NetworkAddresses

Write-Host ""
Write-Host "HZA Lunch Calendar server is running." -ForegroundColor Green
Write-Host "Local:   http://localhost:$Port/" -ForegroundColor Yellow
if ($networkAddresses.Count -gt 0) {
  $firstAddress = $true
  foreach ($networkAddress in $networkAddresses) {
    $label = if ($firstAddress) { "Network" } else { "         " }
    Write-Host ("{0}: http://{1}:{2}/" -f $label, $networkAddress, $Port) -ForegroundColor Yellow
    $firstAddress = $false
  }
} else {
  Write-Host "Network: No LAN IPv4 address detected." -ForegroundColor Yellow
}
Write-Host ""
Write-Host "Press Ctrl+C to stop the server." -ForegroundColor DarkGray
Write-ServerLog "Server started on port $Port from $root"
Invoke-RolloverBackupMaintenance | Out-Null

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $request = $context.Request
    $path = $request.Url.AbsolutePath

    try {
      if ($request.HttpMethod -eq "GET" -and $path -eq "/api/state") {
        Invoke-RolloverBackupMaintenance | Out-Null
        Write-ServerLog "GET /api/state"
        Write-JsonResponse $context 200 (Read-State)
        continue
      }

      if ($request.HttpMethod -eq "GET" -and $path -eq "/api/weekly-results") {
        Write-ServerLog "GET /api/weekly-results"
        Write-JsonResponse $context 200 (Read-WeeklyResults)
        continue
      }

      if ($request.HttpMethod -eq "POST" -and $path -eq "/api/state") {
        $reader = [System.IO.StreamReader]::new($request.InputStream, $request.ContentEncoding)
        $body = $reader.ReadToEnd()
        $reader.Close()
        Write-ServerLog ("POST /api/state body-length=" + $body.Length)

        $incoming = if ([string]::IsNullOrWhiteSpace($body)) { @{} } else { ConvertTo-Hashtable (ConvertFrom-Json $body) }
        $nextState = New-DefaultState

        if ($incoming.ContainsKey("assignments") -and $incoming.assignments -is [System.Collections.IDictionary]) {
          $nextState.assignments = $incoming.assignments
        }

        if ($incoming.ContainsKey("changeLog") -and $incoming.changeLog -is [System.Collections.IEnumerable]) {
          $nextState.changeLog = Get-SafeChangeLog $incoming.changeLog
        }

        if ($incoming.ContainsKey("weekAvailability") -and $incoming.weekAvailability -is [System.Collections.IDictionary]) {
          $nextState.weekAvailability = $incoming.weekAvailability
        }

        if ($incoming.ContainsKey("weekAssignmentBackups") -and $incoming.weekAssignmentBackups -is [System.Collections.IDictionary]) {
          $nextState.weekAssignmentBackups = $incoming.weekAssignmentBackups
        }

        Write-State $nextState
        Write-ServerLog ("Saved state with " + $nextState.assignments.Count + " assignments, " + $nextState.changeLog.Count + " log entries, " + $nextState.weekAvailability.Count + " week-availability blocks, and " + $nextState.weekAssignmentBackups.Count + " week backups")
        Write-JsonResponse $context 200 $nextState
        continue
      }

      if ($request.HttpMethod -eq "POST" -and $path -eq "/api/backup") {
        $reader = [System.IO.StreamReader]::new($request.InputStream, $request.ContentEncoding)
        $body = $reader.ReadToEnd()
        $reader.Close()
        $incoming = if ([string]::IsNullOrWhiteSpace($body)) { @{} } else { ConvertTo-Hashtable (ConvertFrom-Json $body) }
        $label = if ($incoming.ContainsKey("label")) { [string]$incoming.label } else { "manual" }
        Write-ServerLog ("POST /api/backup label=" + $label)
        $stateBeforeBackup = Read-State
        $backup = Write-Backup $label
        $snapshot = $null
        try {
          $snapshot = Save-WeeklySnapshot $stateBeforeBackup $label
        } catch {
          Write-ServerLog ("Weekly snapshot skipped during backup " + $label + ": " + $_.Exception.Message)
        }
        Write-ServerLog ("Created backup " + $backup.fileName)
        if ($snapshot) {
          Write-ServerLog ("Saved weekly snapshot for " + $snapshot.weekKey)
        }
        Write-JsonResponse $context 200 @{
          fileName = $backup.fileName
          path = $backup.path
          snapshotWeekKey = if ($snapshot) { $snapshot.weekKey } else { $null }
        }
        continue
      }

      if ($request.HttpMethod -ne "GET") {
        Write-TextResponse $context 405 "Method not allowed."
        continue
      }

      $filePath = Get-SafeFilePath $path
      if (-not $filePath -or -not (Test-Path $filePath -PathType Leaf)) {
        Write-TextResponse $context 404 "Not found."
        continue
      }

      $bytes = [System.IO.File]::ReadAllBytes($filePath)
      $context.Response.StatusCode = 200
      $context.Response.ContentType = Get-ContentType $filePath
      $context.Response.ContentLength64 = $bytes.Length
      $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $context.Response.OutputStream.Close()
    } catch {
      Write-ServerLog ("Request failed: " + $_.Exception.Message)
      Try-WriteErrorResponse $context 500 ("Server error: " + $_.Exception.Message)
    }
  }
} finally {
  Write-ServerLog "Server stopped"
  $listener.Stop()
  $listener.Close()
}
