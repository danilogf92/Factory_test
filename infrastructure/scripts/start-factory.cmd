@echo off
setlocal
pushd "%~dp0..\.."
call npm run dev
set "RC=%ERRORLEVEL%"
popd
exit /b %RC%
