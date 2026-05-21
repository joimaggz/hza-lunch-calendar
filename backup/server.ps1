param(
  [int]$Port = 3000,
  [string]$HostName = "+"
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dataDir = Join-Path $root "data"
$statePath = Join-Path $dataDir "state.json"
$logPath = Join-Path $dataDir "server.log"

if (-not (Test-Path $dataDir)) {
  New-Item -ItemType Directory -Path $dataDir | Out-Null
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
    return $state
  } catch {
    $defaultState = New-DefaultState
    Write-State $defaultState
    return $defaultState
  }
}

function Write-State([hashtable]$state) {
  if (-not (Test-Path $dataDir)) {
    New-Item -ItemType Directory -Path $dataDir | Out-Null
  }
  $json = $state | ConvertTo-Json -Depth 8
  Set-Content -Path $statePath -Value $json -Encoding UTF8
}

function Write-ServerLog([string]$message) {
  $line = "$(Get-Date -Format s) $message"
  Add-Content -Path $logPath -Value $line -Encoding UTF8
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

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $request = $context.Request
    $path = $request.Url.AbsolutePath

    try {
      if ($request.HttpMethod -eq "GET" -and $path -eq "/api/state") {
        Write-ServerLog "GET /api/state"
        Write-JsonResponse $context 200 (Read-State)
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
          $nextState.changeLog = @($incoming.changeLog)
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
      Write-TextResponse $context 500 ("Server error: " + $_.Exception.Message)
    }
  }
} finally {
  Write-ServerLog "Server stopped"
  $listener.Stop()
  $listener.Close()
}
