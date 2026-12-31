@echo off
setlocal
node "%~dp0update.js" %*
exit /b %errorlevel%
