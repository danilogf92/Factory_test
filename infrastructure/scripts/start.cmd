@echo off
setlocal
pushd "%~dp0..\.."
node src/examples/sandbox-demo.js
set "RC=%ERRORLEVEL%"
popd
exit /b %RC%
