param(
    [Parameter(Mandatory=$true)]
    [string]$ModelsDirectory
)
$ErrorActionPreference = "Stop"
# Servidor independiente. No se modifica el contenedor compartido.
$directory = (Resolve-Path -LiteralPath $ModelsDirectory).Path
if (-not (Test-Path -LiteralPath (Join-Path $directory "manifests") -PathType Container) -or
    -not (Test-Path -LiteralPath (Join-Path $directory "blobs") -PathType Container)) {
    throw "La carpeta debe contener manifests y blobs."
}
if (Get-NetTCPConnection -LocalPort 20007 -State Listen -ErrorAction SilentlyContinue) {
    throw "El puerto 20007 ya esta ocupado. Verifica la instancia antes de iniciar otra."
}
$env:OLLAMA_MODELS = $directory
$env:OLLAMA_HOST = "127.0.0.1:20007"
$env:OLLAMA_NOPRUNE = "true"
Write-Host "Iniciando Ollama local en 127.0.0.1:20007. Mantener esta terminal abierta."
& ollama serve
exit $LASTEXITCODE
