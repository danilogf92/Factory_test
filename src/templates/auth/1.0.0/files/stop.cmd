@echo off
setlocal
pushd "%~dp0"
for %%I in ("%CD%") do set "PROJECT=%%~nxI"
if not exist ".env.development" goto fail
docker compose --env-file .env.development -p "%PROJECT%" -f infrastructure/compose.yml stop
set "RC=%ERRORLEVEL%"
popd
exit /b %RC%
:fail
echo No se encontro .env.development.
popd
exit /b 1
