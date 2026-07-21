
$ErrorActionPreference = "Stop"

$SystemName = "sacramento-rpg"
$SourceFolder = [IO.Path]::GetFullPath($PSScriptRoot)
$ManifestPath = Join-Path $SourceFolder "system.json"
$ReleaseDirectory = Join-Path $SourceFolder "release"
$OutZip = Join-Path $ReleaseDirectory "release.zip"
$PendingZip = Join-Path $ReleaseDirectory "release.new.zip"
$TempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$TempDir = Join-Path $TempRoot "$SystemName-release-$([Guid]::NewGuid().ToString('N'))"

$Manifest = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json
if ($Manifest.id -ne $SystemName) {
    throw "ID inesperado no manifesto: '$($Manifest.id)'."
}

$IncludeItems = @(
    "assets",
    "css",
    "i18n",
    "module",
    "templates",
    "system.json",
    "template.json",
    "README.md",
    ".gitignore"
)

New-Item -ItemType Directory -Path $TempDir | Out-Null

try {
    Write-Host "Copiando arquivos essenciais..."
    foreach ($Item in $IncludeItems) {
        $ItemPath = Join-Path $SourceFolder $Item
        if (-not (Test-Path -LiteralPath $ItemPath)) {
            throw "Arquivo obrigatório ausente: $Item"
        }

        Copy-Item -LiteralPath $ItemPath -Destination (Join-Path $TempDir $Item) -Recurse -Force
    }

    Write-Host "Copiando somente os packs declarados no manifesto..."
    foreach ($Pack in $Manifest.packs) {
        $RelativePackPath = [string]$Pack.path
        if ([IO.Path]::IsPathRooted($RelativePackPath) -or $RelativePackPath -match '(^|[\\/])\.\.([\\/]|$)') {
            throw "Caminho de pack inválido: $RelativePackPath"
        }

        $PackSource = [IO.Path]::GetFullPath((Join-Path $SourceFolder $RelativePackPath))
        if (-not $PackSource.StartsWith($SourceFolder + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
            throw "Pack fora da pasta do sistema: $RelativePackPath"
        }
        if (-not (Test-Path -LiteralPath $PackSource)) {
            throw "Pack declarado não encontrado: $RelativePackPath"
        }

        $PackDestination = Join-Path $TempDir $RelativePackPath
        $PackDestinationDirectory = Split-Path -Parent $PackDestination
        New-Item -ItemType Directory -Path $PackDestinationDirectory -Force | Out-Null
        Copy-Item -LiteralPath $PackSource -Destination $PackDestination -Recurse -Force
    }

    New-Item -ItemType Directory -Path $ReleaseDirectory -Force | Out-Null
    if (Test-Path -LiteralPath $PendingZip) {
        Remove-Item -LiteralPath $PendingZip -Force
    }

    Write-Host "Compactando o novo release..."
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::CreateFromDirectory(
        $TempDir,
        $PendingZip,
        [IO.Compression.CompressionLevel]::Optimal,
        $false
    )

    Write-Host "Substituindo $OutZip..."
    $ReleaseUpdated = $false
    foreach ($Attempt in 1..10) {
        try {
            [IO.File]::Move($PendingZip, $OutZip, $true)
            $ReleaseUpdated = $true
            break
        }
        catch {
            if ($Attempt -eq 10) {
                throw
            }
            Start-Sleep -Milliseconds 500
        }
    }

    if (-not $ReleaseUpdated) {
        throw "Não foi possível substituir o release."
    }
}
finally {
    $ResolvedTempDir = [IO.Path]::GetFullPath($TempDir)
    if ($ResolvedTempDir.StartsWith($TempRoot, [StringComparison]::OrdinalIgnoreCase) -and
        (Test-Path -LiteralPath $ResolvedTempDir)) {
        Remove-Item -LiteralPath $ResolvedTempDir -Recurse -Force
    }
    if (Test-Path -LiteralPath $PendingZip) {
        Remove-Item -LiteralPath $PendingZip -Force
    }
}

$ZipSizeMiB = (Get-Item -LiteralPath $OutZip).Length / 1MB
Write-Host ("Release concluído: {0} ({1:N2} MiB)" -f $OutZip, $ZipSizeMiB)
