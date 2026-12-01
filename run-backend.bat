@echo off
setlocal

if not "%~1"=="" (
  echo Error: This script takes no arguments. Set LOCAL_HTTP_HOST to override the detected address. 1>&2
  exit /b 1
)
where docker >nul 2>nul
if errorlevel 1 (
  echo Error: Docker with Compose is required. 1>&2
  exit /b 1
)
if not defined LOCAL_HTTP_HOST (
  for /f "delims=" %%I in ('powershell -NoProfile -NonInteractive -Command "$ErrorActionPreference = 'Stop'; $ip = @(Find-NetRoute -RemoteIPAddress '1.1.1.1' | Where-Object { $_.IPAddress })[0].IPAddress; if (-not $ip -or $ip -like '127.*' -or $ip -like '169.254.*') { throw 'No usable network address found.' }; $ip"') do set "LOCAL_HTTP_HOST=%%I"
)
if not defined LOCAL_HTTP_HOST (
  echo Error: Could not detect a network address. Set LOCAL_HTTP_HOST explicitly and retry. 1>&2
  exit /b 1
)
pushd "%~dp0services\status-backend"
if errorlevel 1 exit /b 1

call docker compose config --quiet
if errorlevel 1 goto :failed

echo Warning: The unauthenticated backend will be accessible at %LOCAL_HTTP_HOST% on your network.
echo Warning: Restarting the backend resets all demo data.
call docker compose stop
if errorlevel 1 goto :failed
call docker compose up --build -d
if errorlevel 1 goto :failed

echo Backend and PostgreSQL started. Connect to %LOCAL_HTTP_HOST% on port 8080 unless LOCAL_HTTP_PORT is set.
popd
exit /b 0

:failed
echo Error: Docker Compose restart failed. 1>&2
popd
exit /b 1
