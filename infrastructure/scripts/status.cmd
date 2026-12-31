@echo off
docker ps -a --filter "label=learn-ia-factory.runner=true" --format "table {{.Names}}\t{{.Status}}\t{{.Image}}"
exit /b %ERRORLEVEL%
