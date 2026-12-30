$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$out = if ($env:WEBTOP_SMOKE_OUT) { $env:WEBTOP_SMOKE_OUT } else { Join-Path $env:TEMP "webtop-smoke-windows" }
New-Item -ItemType Directory -Force -Path $out | Out-Null
Remove-Item (Join-Path $out "result.json") -ErrorAction SilentlyContinue
Remove-Item (Join-Path $out "windows-beta.png") -ErrorAction SilentlyContinue
$env:WEBTOP_MOCK_DELAY = "3"
$mock = Start-Process -FilePath "python" -ArgumentList "$root\tests\mock_webtop.py" -PassThru -WindowStyle Hidden
$frame = Start-Process -FilePath "python" -ArgumentList "-c", "from tests.mock_webtop import serve; s=serve(8766); s.serve_forever()" -WorkingDirectory $root -PassThru -WindowStyle Hidden
$env:WEBTOP_MOCK_DELAY = "3"
Start-Sleep -Seconds 1
$settingsDir = Join-Path $env:LOCALAPPDATA "WebTopNative"
New-Item -ItemType Directory -Force -Path $settingsDir | Out-Null
Remove-Item (Join-Path $settingsDir "beta-cache.json") -ErrorAction SilentlyContinue
Set-Content -Path (Join-Path $settingsDir "settings.txt") -Value "betaGui=1"
$exe = Get-ChildItem -Path "$root\windows\bin" -Recurse -Filter WebTopNative.exe | Select-Object -First 1
if (-not $exe) { throw "WebTopNative.exe was not built." }
$env:WEBTOP_NATIVE_TEST = "1"
$env:WEBTOP_NATIVE_HOME = "http://127.0.0.1:8765/"
$env:WEBTOP_NATIVE_API = "http://127.0.0.1:8765"
$env:WEBTOP_NATIVE_RESULT = Join-Path $out "result.json"
$env:WEBTOP_NATIVE_SHOT = Join-Path $out "windows-beta.png"
$app = Start-Process -FilePath $exe.FullName -PassThru
$deadline = (Get-Date).AddSeconds(60)
while ((Get-Date) -lt $deadline -and -not (Test-Path $env:WEBTOP_NATIVE_RESULT)) {
  if ($app.HasExited) { break }
  Start-Sleep -Milliseconds 400
}
if (-not $app.HasExited) { Stop-Process -Id $app.Id -Force }
if (-not $mock.HasExited) { Stop-Process -Id $mock.Id -Force }
if ($frame -and -not $frame.HasExited) { Stop-Process -Id $frame.Id -Force }
$popups = Get-Process | Where-Object { $_.MainWindowTitle -like "*Checking your Browser*" }
if ($popups) { throw "Windows smoke opened a browser-check popup." }
if (-not (Test-Path $env:WEBTOP_NATIVE_RESULT)) { throw "Windows smoke did not write beta data." }
$json = Get-Content $env:WEBTOP_NATIVE_RESULT -Raw
if ($json -notmatch "Math") { throw "Windows smoke beta data did not include the mocked lesson." }
if (-not (Test-Path $env:WEBTOP_NATIVE_SHOT)) { throw "Windows smoke screenshot was not saved." }
Write-Host "PASS"
