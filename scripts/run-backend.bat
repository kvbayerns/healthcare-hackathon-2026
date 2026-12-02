@echo off
rem Start the Plan B backend (Spring Boot) with the KVB operator dashboard (Windows).
rem   Dashboard: http://localhost:8080/operator/
rem Demo profile with an in-memory H2 database: all data and accounts are lost when it stops.
rem
rem   scripts\run-backend.bat            only this computer (run scripts\building-all.bat first)
rem   scripts\run-backend.bat --share    also reachable from phones/teammates on the same trusted network
rem   scripts\run-backend.bat --docker   build and run the backend in Docker instead (no local Java/Node needed)
rem   scripts\run-backend.bat --oidc     also start the local Keycloak demo realm and enable OIDC sign-in
rem Options can be combined (except --docker with --oidc). Stop with Ctrl+C.
rem
rem Staff login: STAFF_AUTH_USERNAME (default: staffdemo) and STAFF_AUTH_PASSWORD (prompted if not set).
rem Port: PORT (default: 8080).
setlocal
set "ROOT=%~dp0.."
set "BACKEND=%ROOT%\services\planb_backend"
set "JAR=%BACKEND%\target\planb-backend.jar"
set SHARE=
set DOCKER=
set OIDC=

:args
if "%~1"=="" goto :args_done
if /i "%~1"=="--share" (set SHARE=1) else if /i "%~1"=="--docker" (set DOCKER=1) else if /i "%~1"=="--oidc" (set OIDC=1) else (
  echo Unknown option: %~1 1>&2
  exit /b 1
)
shift
goto :args
:args_done

if defined DOCKER if defined OIDC (
  echo Error: --oidc only works with the local Java backend, not with --docker. 1>&2
  exit /b 1
)
if not defined PORT set PORT=8080

if defined DOCKER (
  call :check_docker || exit /b 1
) else (
  call "%~dp0check-java.bat" || exit /b 1
  if not exist "%JAR%" (
    echo Error: backend is not built yet. Run scripts\building-all.bat --no-app first. 1>&2
    exit /b 1
  )
)
if defined OIDC (
  call :check_docker || exit /b 1
)

netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul && (
  echo Error: port %PORT% is already in use. Stop the other server or set PORT, e.g. "set PORT=8081". 1>&2
  exit /b 1
)

if not defined STAFF_AUTH_USERNAME set "STAFF_AUTH_USERNAME=staffdemo"
if not defined STAFF_AUTH_PASSWORD (
  for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Console]::Error.Write('Choose a staff password for user %STAFF_AUTH_USERNAME%: '); $s = Read-Host -AsSecureString; [Net.NetworkCredential]::new('', $s).Password"`) do set "STAFF_AUTH_PASSWORD=%%p"
)
if not defined STAFF_AUTH_PASSWORD (
  echo Error: a staff password is required. 1>&2
  exit /b 1
)

set "BIND=127.0.0.1"
if defined SHARE set "BIND=0.0.0.0"
if defined SHARE call :share_info
if defined OIDC call :start_oidc || exit /b 1

echo.
echo Dashboard: http://localhost:%PORT%/operator/   user: %STAFF_AUTH_USERNAME%
echo Next: create a practice account for the app with scripts\create-practice-account.bat
echo Stop with Ctrl+C. All demo data is lost when the backend stops.
echo.

if defined DOCKER (
  set "LOCAL_HTTP_HOST=%BIND%"
  set "LOCAL_HTTP_PORT=%PORT%"
  docker compose -f "%BACKEND%\compose.yaml" up --build
  exit /b
)

set "JAVA_EXE=java"
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" set "JAVA_EXE=%JAVA_HOME%\bin\java.exe"
"%JAVA_EXE%" -jar "%JAR%" --server.address=%BIND%
exit /b

:check_docker
where docker >nul 2>nul || (echo Error: Docker is required: https://www.docker.com/products/docker-desktop/ 1>&2 & exit /b 1)
docker info >nul 2>nul || (echo Error: Docker is not running. Start Docker Desktop and try again. 1>&2 & exit /b 1)
exit /b 0

:share_info
set "LAN_IP="
for /f "delims=" %%i in ('powershell -NoProfile -NonInteractive -Command "$ip = @(Find-NetRoute -RemoteIPAddress '1.1.1.1' -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress })[0].IPAddress; if ($ip) { $ip }"') do set "LAN_IP=%%i"
if not defined LAN_IP set "LAN_IP=YOUR-IP"
echo Sharing on your network:
echo   Dashboard:            http://%LAN_IP%:%PORT%/operator/
echo   App "Server-Adresse": http://%LAN_IP%:%PORT%/
echo Warning: unencrypted HTTP; only use a trusted network and synthetic data.
echo If phones cannot connect, allow Java (or Docker) through the Windows firewall for private networks.
exit /b 0

:start_oidc
echo Starting the local Keycloak demo realm on http://localhost:8180/ ...
docker compose --project-name planb-oidc-demo -f "%ROOT%\infra\local\oidc\compose.yaml" up -d || exit /b 1
set "OPERATOR_OIDC_ENABLED=true"
set "OPERATOR_OIDC_AUTHORITY=http://localhost:8180/realms/kvb-demo"
set "OPERATOR_OIDC_CLIENT_ID=operator-web"
set "OPERATOR_OIDC_ISSUER_URI=http://localhost:8180/realms/kvb-demo"
set "OPERATOR_OIDC_JWK_SET_URI=http://localhost:8180/realms/kvb-demo/protocol/openid-connect/certs"
set "OPERATOR_OIDC_AUDIENCE=operator-api"
echo OIDC dashboard login: operatordemo / operator-demo-password (local demo realm only)
echo Stop Keycloak later: docker compose --project-name planb-oidc-demo -f infra\local\oidc\compose.yaml down --volumes
exit /b 0
