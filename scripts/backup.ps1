param([string]$Destination = (Join-Path $PSScriptRoot '..\backups'))
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$sha = (git -C $root rev-parse --short HEAD).Trim()
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$file = Join-Path $Destination "MyWorld-$sha-$stamp.zip"
git -C $root archive --format=zip --output=$file HEAD
if ($LASTEXITCODE -ne 0) { throw 'git archive failed' }
Write-Output $file
