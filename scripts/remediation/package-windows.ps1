$ErrorActionPreference = 'Stop'
$bundle = Join-Path $PWD 'build/windows/x64/runner/Release'
if (!(Test-Path -LiteralPath (Join-Path $bundle 'farad.exe'))) { throw 'Actual Farad executable missing' }
$output = Join-Path $PWD 'remediation-output'
New-Item -ItemType Directory -Path $output -Force | Out-Null
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (!(Test-Path -LiteralPath $vswhere)) { throw 'Official Visual Studio inventory tool missing' }
$visualStudio = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if ($LASTEXITCODE -ne 0 -or !$visualStudio) { throw 'Official C++ toolchain missing' }
$redistPattern = Join-Path $visualStudio 'VC\Redist\MSVC\*\x64\Microsoft.VC14*.CRT'
$redist = Get-ChildItem -Path $redistPattern -Directory -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
if (!$redist) { throw 'Official redistributable runtime is unavailable' }
$runtime = @()
foreach ($dll in Get-ChildItem -LiteralPath $redist.FullName -Filter '*.dll') {
  $signature = Get-AuthenticodeSignature -LiteralPath $dll.FullName
  if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Microsoft Corporation') { throw 'Unverified runtime dependency' }
  Copy-Item -LiteralPath $dll.FullName -Destination (Join-Path $bundle $dll.Name)
  $runtime += $dll.Name
}
$signature = Get-AuthenticodeSignature -LiteralPath (Join-Path $bundle 'farad.exe')
if ($signature.Status -ne 'NotSigned') { throw 'Unexpected existing Windows signing identity; review before replacing' }
Compress-Archive -LiteralPath $bundle -DestinationPath (Join-Path $output 'Farad-2.2.3-Windows-RUNTIME-INCLUDED-UNSIGNED.zip') -Force
$stage = Join-Path $env:RUNNER_TEMP 'farad-msix'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
Copy-Item -Path (Join-Path $bundle '*') -Destination $stage -Recurse
$assets = Join-Path $stage 'Assets'
New-Item -ItemType Directory -Path $assets -Force | Out-Null
Add-Type -AssemblyName System.Drawing
$source = [System.Drawing.Image]::FromFile((Join-Path $PWD 'assets/icon/logo.png'))
try {
  foreach ($item in @(@('Square44x44Logo.png',44),@('Square150x150Logo.png',150),@('StoreLogo.png',50))) {
    $bitmap = [System.Drawing.Bitmap]::new($item[1],$item[1]);$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try { $graphics.DrawImage($source,0,0,$item[1],$item[1]);$bitmap.Save((Join-Path $assets $item[0]),[System.Drawing.Imaging.ImageFormat]::Png) } finally { $graphics.Dispose();$bitmap.Dispose() }
  }
} finally { $source.Dispose() }
$assigned = ![string]::IsNullOrWhiteSpace($env:WINDOWS_STORE_IDENTITY_NAME) -and ![string]::IsNullOrWhiteSpace($env:WINDOWS_STORE_PUBLISHER)
$identity = if ($assigned) { $env:WINDOWS_STORE_IDENTITY_NAME } else { 'PraeAutonomousSystems.Farad' }
$publisher = if ($assigned) { $env:WINDOWS_STORE_PUBLISHER } else { 'CN=Prae Autonomous Systems' }
if ($identity -notmatch '^[A-Za-z0-9.-]{3,50}$' -or $publisher -notmatch '^CN=[^<>\r\n]+$') { throw 'Invalid package identity' }
$identity = [System.Security.SecurityElement]::Escape($identity)
$publisher = [System.Security.SecurityElement]::Escape($publisher)
$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10" xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10" xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities" IgnorableNamespaces="uap rescap">
  <Identity Name="$identity" Publisher="$publisher" Version="2.2.25.0" ProcessorArchitecture="x64"/>
  <Properties><DisplayName>Farad</DisplayName><PublisherDisplayName>Prae Autonomous Systems</PublisherDisplayName><Logo>Assets\StoreLogo.png</Logo></Properties>
  <Resources><Resource Language="en-us"/></Resources>
  <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0"/></Dependencies>
  <Applications><Application Id="Farad" Executable="farad.exe" EntryPoint="Windows.FullTrustApplication"><uap:VisualElements DisplayName="Farad" Description="Plan a public-place journey. No real rides or deliveries are arranged." BackgroundColor="transparent" Square44x44Logo="Assets\Square44x44Logo.png" Square150x150Logo="Assets\Square150x150Logo.png"/></Application></Applications>
  <Capabilities><rescap:Capability Name="runFullTrust"/></Capabilities>
</Package>
"@
[IO.File]::WriteAllText((Join-Path $stage 'AppxManifest.xml'),$manifest,[Text.UTF8Encoding]::new($false))
$makeappx = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe' | Sort-Object FullName | Select-Object -Last 1
if (!$makeappx) { throw 'Official Windows packaging SDK unavailable' }
$msix = Join-Path $output 'Farad-2.2.3-MSIX-UNSIGNED-IDENTITY-UNVERIFIED.msix'
& $makeappx.FullName pack /d $stage /p $msix /o
if ($LASTEXITCODE -ne 0) { throw 'MSIX structural validation failed' }
$process = Start-Process -FilePath (Join-Path $bundle 'farad.exe') -WorkingDirectory $bundle -WindowStyle Hidden -PassThru
Start-Sleep -Seconds 12
$launched = !$process.HasExited
if ($launched) { Stop-Process -Id $process.Id }
if (!$launched) { throw 'Actual Windows process exited during launch smoke test' }
@{ source=$env:GITHUB_SHA; microsoftRuntimes=$runtime; executableSignature='NotSigned'; msixStructurallyValidated=$true; storeIdentityProvided=$assigned; storePublisherIdentityVerified=$false; processLaunchSmokePassed=$true; cleanComputerTested=$false; storeReady=$false; trustedPublicSigning=$false } | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $output 'windows-receipt.json')
@'
This is an unsigned MSIX engineering package. Do not install a test root, bypass SmartScreen or disable security. A verified Partner Center app identity and Microsoft Store certification/signing are required before public Store installation. Store signing does not automatically sign the portable EXE for Uptodown.
'@ | Set-Content (Join-Path $output 'MSIX-READ-BEFORE-USE.txt')
