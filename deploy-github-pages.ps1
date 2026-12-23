<#
.SYNOPSIS
    Publica el build de Angular en la rama gh-pages sin tocar el arbol de trabajo.

.DESCRIPTION
    Usa un git worktree temporal basado en origin/gh-pages, copia solo el build
    y .nojekyll, hace commit y empuja a gh-pages SIN --force.
    Con -DryRun (alias -WhatIf) prepara todo pero no hace commit ni push.

.EXAMPLE
    .\deploy-github-pages.ps1 -DryRun
    .\deploy-github-pages.ps1
#>
[CmdletBinding()]
param(
    [Alias('WhatIf')]
    [switch]$DryRun,
    [string]$BaseHref = '/plantilla-cierre-2.0/',
    [string]$SiteUrl = 'https://pablogiraldoe1.github.io/plantilla-cierre-2.0/'
)

$ErrorActionPreference = 'Stop'
$repo = $PSScriptRoot
$buildDir = Join-Path $repo 'dist\incidentes-angular\browser'
$worktree = Join-Path ([IO.Path]::GetTempPath()) ("gh-pages-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
$worktreeCreado = $false

function Invoke-Git {
    # Ejecuta git y aborta si el codigo de salida no es 0.
    param([string]$Dir, [string[]]$GitArgs)
    $ErrorActionPreference = 'Continue'   # git escribe progreso en stderr
    $salida = & git -C $Dir @GitArgs 2>&1 | ForEach-Object { "$_" }
    if ($LASTEXITCODE -ne 0) {
        throw "git $($GitArgs -join ' ') fallo (codigo $LASTEXITCODE): $($salida -join "`n")"
    }
    return $salida
}

function Write-Paso([string]$Texto) { Write-Host "[deploy] $Texto" -ForegroundColor Cyan }

try {
    if ($DryRun) { Write-Host '[deploy] MODO DRY-RUN: no se hara commit ni push.' -ForegroundColor Yellow }

    # (a) Validaciones del arbol principal (solo lectura)
    Write-Paso 'Validando rama y cambios sin commit...'
    $rama = (Invoke-Git $repo @('rev-parse', '--abbrev-ref', 'HEAD') | Select-Object -First 1).ToString().Trim()
    if ($rama -ne 'main') { throw "Debes estar en la rama main (actual: $rama)." }
    $sucio = Invoke-Git $repo @('status', '--porcelain', '--', 'src')
    if ($sucio) { throw "Hay cambios sin commit en src/. Haz commit antes de desplegar:`n$($sucio -join "`n")" }

    if (-not (Test-Path (Join-Path $buildDir 'index.html'))) {
        Write-Paso 'No hay build en dist; compilando para produccion...'
        Push-Location $repo
        try {
            & npx ng build --configuration production --base-href $BaseHref
            if ($LASTEXITCODE -ne 0) { throw "ng build fallo (codigo $LASTEXITCODE)." }
        } finally { Pop-Location }
        if (-not (Test-Path (Join-Path $buildDir 'index.html'))) { throw "El build no genero $buildDir." }
    }

    # (b) Worktree temporal desde origin/gh-pages
    Write-Paso 'Obteniendo origin/gh-pages...'
    Invoke-Git $repo @('fetch', 'origin', 'gh-pages') | Out-Null
    Write-Paso "Creando worktree temporal en $worktree"
    Invoke-Git $repo @('worktree', 'add', '--detach', $worktree, 'origin/gh-pages') | Out-Null
    $worktreeCreado = $true

    # Vaciar solo el worktree temporal (nunca el repo principal), conservando .git
    Get-ChildItem -LiteralPath $worktree -Force | Where-Object { $_.Name -ne '.git' } |
        Remove-Item -Recurse -Force
    Copy-Item -Path (Join-Path $buildDir '*') -Destination $worktree -Recurse -Force
    New-Item -ItemType File -Path (Join-Path $worktree '.nojekyll') -Force | Out-Null

    Invoke-Git $worktree @('add', '-A') | Out-Null
    $cambios = Invoke-Git $worktree @('status', '--porcelain')
    if (-not $cambios) {
        Write-Host '[deploy] No hay cambios respecto a gh-pages. Nada que publicar.' -ForegroundColor Green
        return
    }
    $total = @($cambios).Count
    Write-Paso "Archivos con cambios respecto a gh-pages: $total"

    if ($DryRun) {
        Write-Host "[deploy] DRY-RUN: se haria commit de $total archivos y 'git push origin HEAD:gh-pages' (sin --force)." -ForegroundColor Yellow
        return
    }

    $mensaje = "Deploy: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    Invoke-Git $worktree @('commit', '-m', $mensaje) | Out-Null
    Write-Paso 'Subiendo a gh-pages (sin --force)...'
    Invoke-Git $worktree @('push', 'origin', 'HEAD:gh-pages') | Out-Null

    Write-Host '[deploy] Despliegue completado.' -ForegroundColor Green
    Write-Host "[deploy] URL: $SiteUrl (puede tardar unos minutos)" -ForegroundColor Cyan
}
catch {
    Write-Host "[deploy] ERROR: $($_.Exception.Message)" -ForegroundColor Red
    $global:LASTEXITCODE = 1
    exit 1
}
finally {
    # (e) Limpieza del worktree aun si hubo fallo
    if ($worktreeCreado) {
        & git -C $repo worktree remove --force $worktree 2>&1 | Out-Null
        & git -C $repo worktree prune 2>&1 | Out-Null
    }
}
