@echo off
setlocal
pushd "%~dp0"
for %%I in ("%CD%") do set "PROJECT=%%~nxI"
if not exist ".env.development" copy ".env.development.example" ".env.development" >nul
docker compose --env-file .env.development -p "%PROJECT%" -f infrastructure/compose.yml config --quiet
if errorlevel 1 goto fail
docker compose --env-file .env.development -p "%PROJECT%" -f infrastructure/compose.yml up -d --build --wait
if errorlevel 1 goto fail
echo Proyecto iniciado. Consulta los puertos publicados:
docker compose --env-file .env.development -p "%PROJECT%" -f infrastructure/compose.yml ps
popd
exit /b 0
:fail
echo No se pudo iniciar el proyecto. Se conservan los contenedores y datos.
popd
exit /b 1
