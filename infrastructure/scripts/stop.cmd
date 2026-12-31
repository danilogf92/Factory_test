@echo off
setlocal
if "%~1"=="" (
  echo Uso: stop.cmd NOMBRE_EXACTO_DEL_RUNNER
  echo Consulta status.cmd primero. Solo elimina un runner propio confirmado.
  exit /b 1
)
pushd "%~dp0..\.."
node src/examples/runner-stop.js "%~1"
set "RC=%ERRORLEVEL%"
popd
exit /b %RC%
