# Runs inside Windows Sandbox for scripts/fork-install-test.ts: installs the
# previous fork release, if any, launches it and leaves a marker in its data
# folder, installs the new installer over it, launches it again and checks
# the marker and the database survived. It writes result.json, a log and a
# picture of the screen after each launch to the writable folder, then shuts
# the sandbox down.
param([string]$In = 'C:\fork-test\in', [string]$Out = 'C:\fork-test\out')

$ErrorActionPreference = 'Stop'
$plan = Get-Content -Raw -LiteralPath (Join-Path $In 'plan.json') | ConvertFrom-Json
$app = Join-Path $env:LOCALAPPDATA 'Programs\infinitary\Infinitary.exe'
$data = Join-Path $env:APPDATA 'infinitary'
$db = Join-Path $data 'firstmate.db'
$marker = Join-Path $data 'fork-install-test-marker.txt'
$checks = New-Object System.Collections.ArrayList

function Log([string]$line) {
  Add-Content -LiteralPath (Join-Path $Out 'log.txt') -Value ("{0:HH:mm:ss} {1}" -f (Get-Date), $line)
}
function Check([string]$name, [bool]$passed, [string]$detail) {
  [void]$checks.Add([ordered]@{ name = $name; passed = $passed; detail = $detail })
  Log ("{0} {1}: {2}" -f $(if ($passed) { 'PASS' } else { 'FAIL' }), $name, $detail)
}

function Install([string]$installer, [string]$version) {
  Log "Installing $version"
  # electron-builder's one-click installer: /S installs silently for this person.
  $run = Start-Process -FilePath (Join-Path $In $installer) -ArgumentList '/S' -PassThru -Wait
  $installed = if (Test-Path -LiteralPath $app) { (Get-Item -LiteralPath $app).VersionInfo.ProductVersion } else { '' }
  Check "install $version" ($run.ExitCode -eq 0 -and $installed -eq $version) "exit $($run.ExitCode), installed '$installed'"
}

# Started as the Start menu starts it; a window on screen counts as started.
function Launch([string]$label) {
  Log "Launching ($label)"
  Start-Process -FilePath $app | Out-Null
  $deadline = (Get-Date).AddSeconds(240)
  $window = $null
  while ((Get-Date) -lt $deadline -and -not $window) {
    Start-Sleep -Seconds 2
    $window = Get-Process -Name Infinitary -ErrorAction SilentlyContinue |
      Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
  }
  Check "window opens ($label)" ([bool]$window) $(if ($window) { "title '$($window.MainWindowTitle)'" } else { 'no window in 240 s' })
  if (-not $window) { return }
  # A copy that opens and then crashes at start fails here, not on the person's computer.
  Start-Sleep -Seconds 45
  $alive = Get-Process -Id $window.Id -ErrorAction SilentlyContinue
  Check "still running 45 s later ($label)" ([bool]$alive) ''
  Check "database present ($label)" (Test-Path -LiteralPath $db) $db
}

function Picture([string]$name) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
  $bitmap.Save((Join-Path $Out $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose(); $bitmap.Dispose()
}

# Closes the window as a person does, then ends what is left, as the update's hand-over does.
function Quit {
  Get-Process -Name Infinitary -ErrorAction SilentlyContinue | ForEach-Object { [void]$_.CloseMainWindow() }
  Start-Sleep -Seconds 15
  Get-Process -Name Infinitary -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Seconds 3
}

try {
  $first = if ($plan.previous) { $plan.previous } else { $plan.next }
  Install $first.installer $first.version
  Launch $first.version
  Picture 'before.png'
  $stamp = [guid]::NewGuid().ToString()
  Set-Content -LiteralPath $marker -Value $stamp -NoNewline
  $created = if (Test-Path -LiteralPath $db) { (Get-Item -LiteralPath $db).CreationTimeUtc.ToString('o') } else { '' }
  Quit
  if ($plan.previous) { Install $plan.next.installer $plan.next.version }
  Launch $plan.next.version
  Picture 'after.png'
  $kept = (Test-Path -LiteralPath $marker) -and ((Get-Content -Raw -LiteralPath $marker) -eq $stamp)
  Check 'data folder kept' $kept $marker
  $same = (Test-Path -LiteralPath $db) -and ((Get-Item -LiteralPath $db).CreationTimeUtc.ToString('o') -eq $created)
  Check 'database kept, not made again' ($same -and $created -ne '') "created $created"
  Quit
} catch {
  Check 'test ran to the end' $false $_.Exception.Message
}

$failed = @($checks | Where-Object { -not $_.passed }).Count
$result = [ordered]@{ passed = ($failed -eq 0 -and $checks.Count -gt 0); checks = $checks }
$result | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $Out 'result.json')
shutdown.exe /s /t 5
