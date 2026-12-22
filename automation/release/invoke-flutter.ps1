$ErrorActionPreference='Stop'
$taskArguments=@($env:PRAE_FLUTTER_ARGUMENTS | ConvertFrom-Json)
if ($env:PRAE_FLUTTER_COMMAND -ne 'flutter.bat') { throw 'Unexpected native build command' }
& $env:PRAE_FLUTTER_COMMAND @taskArguments
exit $LASTEXITCODE
