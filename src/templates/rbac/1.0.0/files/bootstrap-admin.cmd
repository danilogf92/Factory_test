@echo off
setlocal
pushd "%~dp0"
if "%~1"=="" goto usage
for %%I in ("%CD%") do set "PROJECT=%%~nxI"
if not exist ".env.development" goto usage
docker compose --env-file .env.development -p "%PROJECT%" -f infrastructure/compose.yml exec backend node dist/rbac/bootstrap-admin.js "%~1"
set "RC=%ERRORLEVEL%"
popd
exit /b %RC%
:usage
echo Uso: bootstrap-admin.cmd correo-de-cuenta-registrada
popd
exit /b 1
