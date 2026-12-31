# Sube la WEB (Traken op, C:\laragon\www\traken) a produccion con un solo comando.
# Uso, desde cualquier carpeta:   .\subir-web.ps1
# Hace lo mismo que "git subir" en la carpeta de la web: guardar cambios, traer lo de GitHub y subir.
$web = 'C:\laragon\www\traken'
if (-not (Test-Path $web)) { Write-Host "No encuentro $web" -ForegroundColor Red; exit 1 }
Set-Location $web

$cambios = git status --porcelain
if (-not $cambios) { Write-Host "No hay cambios nuevos en la web. Nada que subir." -ForegroundColor Yellow; exit 0 }

Write-Host ""
Write-Host "Archivos de la WEB que se van a subir a PRODUCCION:" -ForegroundColor Cyan
git status --short
Write-Host ""
$resp = Read-Host "Escribe SI (en mayusculas) para subir la web"
if ($resp -cne 'SI') { Write-Host "Cancelado. No se subio nada." -ForegroundColor Red; exit 1 }

git subir
if ($LASTEXITCODE -ne 0) { Write-Host "Algo fallo al subir. Revisa el mensaje de arriba." -ForegroundColor Red; exit 1 }
Write-Host ""
Write-Host "Web subida. En unos segundos queda en el servidor." -ForegroundColor Green
