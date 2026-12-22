param(
  [Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{40}$')][string]$ControlCommit,
  [string]$FaradHostingCredential,
  [string]$SharedHostingCredential,
  [string]$MextyHostingCredential,
  [switch]$InstallExistingAndroidSigning
)
$ErrorActionPreference='Stop'
$catalog=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'products.json') -Raw | ConvertFrom-Json
$owner=& gh api user --jq '.login'
if ($LASTEXITCODE -ne 0 -or $owner -ne 'Jerronce') { throw 'Sign in once with gh auth login using Jerronce. No password or token belongs in chat.' }
$ownerId=& gh api user --jq '.id'
function Invoke-GhJson([string]$Route,[object]$Payload) {
  $serialized=$Payload | ConvertTo-Json -Depth 20 -Compress
  $serialized | & gh api --method PUT $Route --input - | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'GitHub protection configuration failed; no production workflow was activated.' }
}
function Set-PrivateSecret([string]$Repo,[string]$Environment,[string]$Name,[string]$Value) {
  if ([string]::IsNullOrWhiteSpace($Value)) { throw "Missing required secret: $Name" }
  # Secret bytes travel only over stdin to gh's public-key encrypted secret API.
  for ($attempt=1; $attempt -le 3; $attempt++) {
    $Value | & gh secret set $Name --repo $Repo --env $Environment
    if ($LASTEXITCODE -eq 0) { return }
    if ($attempt -lt 3) { Start-Sleep -Seconds 2 }
  }
  throw "Secret upload failed: $Name (value withheld)"
}
foreach ($entry in $catalog.products.PSObject.Properties) {
  $id=$entry.Name; $p=$entry.Value; $repo=$p.repository
  $info=& gh api "repos/$repo" | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0 -or $info.private -or -not $info.permissions.admin) { throw 'Existing public repository administrator access is required; paid/private runners are not enabled.' }
  foreach ($suffix in @('production','signing','preview')) {
    $name="$id-$suffix"
    $reviewers=@()
    if ($suffix -ne 'preview') { $reviewers=@(@{type='User';id=[long]$ownerId}) }
    $body=@{wait_timer=0;prevent_self_review=$false;can_admins_bypass=$false;reviewers=$reviewers;deployment_branch_policy=@{protected_branches=$false;custom_branch_policies=$true}}
    Invoke-GhJson "repos/$repo/environments/$name" $body
    $branches=@($p.branch)
    if ($suffix -ne 'signing') { $branches+= $info.default_branch }
    if ($suffix -eq 'preview') { $branches+='codex/ecosystem-cicd-20261222' }
    $policies=& gh api "repos/$repo/environments/$name/deployment-branch-policies" | ConvertFrom-Json
    foreach ($branch in ($branches | Select-Object -Unique)) {
      if (-not ($policies.branch_policies | Where-Object { $_.name -eq $branch -and $_.type -eq 'branch' })) {
        @{name=$branch;type='branch'} | ConvertTo-Json -Compress | & gh api --method POST "repos/$repo/environments/$name/deployment-branch-policies" --input - | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Environment branch restriction setup failed.' }
      }
    }
  }
  foreach ($name in @('PRAE_NATIVE_ENABLED','PRAE_APPLE_SIGNING_ENABLED','PRAE_STORE_UPLOADS_ENABLED','PRAE_ISSUE_ALERTS')) {
    & gh variable set $name --repo $repo --body 'false'
    if ($LASTEXITCODE -ne 0) { throw 'Could not save disabled-by-default activation flags.' }
  }
  & gh variable set PRAE_CONTROL_SHA --repo $repo --body $ControlCommit
  if ($LASTEXITCODE -ne 0) { throw 'Could not pin the reviewed release system commit.' }
  $credentialPath=switch($id) { 'farad' {$FaradHostingCredential} 'mexty' {$MextyHostingCredential} default {$SharedHostingCredential} }
  if ($credentialPath) {
    $credential=Get-Content -LiteralPath $credentialPath -Raw
    $c=$credential | ConvertFrom-Json
    if ($c.type -ne 'service_account' -or $c.project_id -ne $p.project -or -not $c.private_key) { throw 'Wrong existing Hosting credential/project.' }
    foreach ($suffix in @('production','preview')) { Set-PrivateSecret $repo "$id-$suffix" 'FIREBASE_HOSTING_SERVICE_ACCOUNT' $credential }
    $credential=$null; $c=$null
  }
  Write-Output "$id protection configured. Production/store activation remains disabled."
}
if ($InstallExistingAndroidSigning) {
  $privateFolder=Join-Path $env:LOCALAPPDATA 'PraeTechnologies\Farad\app-signing\2026-12-22'
  $existing=Get-Content -LiteralPath (Join-Path $privateFolder 'android-signing.private.json') -Raw | ConvertFrom-Json
  $keystore=Join-Path $privateFolder 'farad-upload.p12'
  if (-not (Test-Path -LiteralPath $keystore) -or -not $existing.password -or -not $existing.alias) { throw 'Recovered existing Android signing identity is incomplete; no new key will be generated.' }
  Set-PrivateSecret 'Jerronce/Farad-App' 'farad-signing' 'ANDROID_KEYSTORE_B64' ([Convert]::ToBase64String([IO.File]::ReadAllBytes($keystore)))
  Set-PrivateSecret 'Jerronce/Farad-App' 'farad-signing' 'ANDROID_STORE_PASSWORD' $existing.password
  Set-PrivateSecret 'Jerronce/Farad-App' 'farad-signing' 'ANDROID_KEY_PASSWORD' $existing.password
  Set-PrivateSecret 'Jerronce/Farad-App' 'farad-signing' 'ANDROID_KEY_ALIAS' $existing.alias
  $existing=$null
  Write-Output 'Existing Farad Android signing stored privately. Native build activation is still off.'
}
Write-Output 'Setup finished without a production release, store upload, new service account or paid service.'

