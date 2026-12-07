@echo off
rem One-call emulator demo (Windows): backend + practice account + Android emulator + Flutter app.
rem   scripts\run-demo.bat          fresh start: restarts the backend and clears the app data
rem   scripts\run-demo.bat --keep   reuse a running backend and keep the app data
rem Opens the backend in its own window. Ctrl+C here only stops the app; close the backend
rem window to stop the backend (its in-memory demo data is lost then).
rem Demo credentials only: staffdemo / demo (staff), praxis_huber / praxis (app login).
setlocal
set "KEEP="
if /i "%~1"=="--keep" set "KEEP=1"
set "ROOT=%~dp0.."
set "JAR=%ROOT%\services\planb_backend\target\planb-backend.jar"
set "EMULATOR=planb_pixel8pro"
set "DEVICE=emulator-5554"
if not defined PORT set "PORT=8080"
set "STAFF_AUTH_USERNAME=staffdemo"
set "STAFF_AUTH_PASSWORD=demo"
set "BACKEND_URL=http://localhost:%PORT%"
set "USERNAME_ARG=praxis_huber"
set "PRACTICE_ARG=Praxis Dr. Huber"
set "PRACTICE_PASSWORD_ARG=praxis"
set "APP_ID=de.kvb.kvb_status_app"

set "ADB=adb"
where adb >nul 2>nul || set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"

if not exist "%JAR%" (
  echo Error: backend is not built yet. Run scripts\building-all.bat --no-app first. 1>&2
  exit /b 1
)

rem 1. Backend in a separate window. Without --keep, a previous Java backend on the port is
rem    stopped first so the in-memory demo database starts empty.
if not defined KEEP call :stop_backend || exit /b 1
call :port_pid
if defined OLD_PID (
  echo Port %PORT% is already in use - assuming the backend is running.
) else (
  echo Starting backend on %BACKEND_URL% ...
  start "Plan B Backend" java -jar "%JAR%" --spring.profiles.active=demo --server.port=%PORT% --server.address=127.0.0.1 --insthealthcom.demo.allow-short-passwords=true
)

rem 2. Emulator (boots in parallel with the backend)
"%ADB%" devices | findstr /b /c:"%DEVICE%" >nul || (
  echo Launching emulator %EMULATOR% ...
  call flutter emulators --launch %EMULATOR%
)

rem 3. Wait for the backend, then create the practice account
echo Waiting for backend ...
set /a TRIES=0
:wait_backend
curl.exe -s -o nul --noproxy "*" "%BACKEND_URL%/operator/" && goto :backend_up
set /a TRIES+=1
if %TRIES% geq 90 (echo Error: backend did not start. Check the backend window. 1>&2 & exit /b 1)
ping -n 3 127.0.0.1 >nul
goto :wait_backend
:backend_up

echo Creating practice account "%USERNAME_ARG%" ...
powershell.exe -NoProfile -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$token = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($env:STAFF_AUTH_USERNAME + ':' + $env:STAFF_AUTH_PASSWORD));" ^
  "$headers = @{ Authorization = 'Basic ' + $token; 'X-Requested-With' = 'XMLHttpRequest' };" ^
  "$body = @{ username = $env:USERNAME_ARG; practiceName = $env:PRACTICE_ARG; password = $env:PRACTICE_PASSWORD_ARG } | ConvertTo-Json -Compress;" ^
  "Invoke-RestMethod -Method Post -Uri ($env:BACKEND_URL + '/api/kvb/accounts') -Headers $headers -ContentType 'application/json' -Body $body | Out-Null"
if errorlevel 1 echo Warning: could not create the practice account (it may already exist). 1>&2

rem 4. Wait for the emulator to finish booting
echo Waiting for emulator %DEVICE% to boot ...
"%ADB%" -s %DEVICE% wait-for-device
:wait_boot
set "BOOTED="
for /f "delims=" %%b in ('"%ADB%" -s %DEVICE% shell getprop sys.boot_completed 2^>nul') do set "BOOTED=%%b"
if not "%BOOTED%"=="1" (ping -n 3 127.0.0.1 >nul & goto :wait_boot)

if not defined KEEP (
  echo Clearing app data on %DEVICE% ...
  "%ADB%" -s %DEVICE% shell pm clear %APP_ID% >nul 2>nul
)

rem 5. Flutter app (stays in this window; press q to quit)
echo.
echo Dashboard: %BACKEND_URL%/operator/   staff: %STAFF_AUTH_USERNAME% / %STAFF_AUTH_PASSWORD%
echo App login: %USERNAME_ARG% / %PRACTICE_PASSWORD_ARG%
echo.
cd /d "%ROOT%\mobil\app"
call flutter run -d %DEVICE% --dart-define=API_BASE_URL=http://10.0.2.2:%PORT%/ --dart-define=MESSAGES_FROM_BACKEND=true
exit /b

rem Sets OLD_PID to the process listening on PORT (independent of the Windows display language).
:port_pid
set "OLD_PID="
for /f %%p in ('powershell -NoProfile -Command "(Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess"') do set "OLD_PID=%%p"
exit /b 0

:stop_backend
call :port_pid
if not defined OLD_PID exit /b 0
tasklist /fi "PID eq %OLD_PID%" /nh | findstr /i "java.exe" >nul || (
  echo Error: port %PORT% is used by another program ^(PID %OLD_PID%^). Stop it or set PORT. 1>&2
  exit /b 1
)
echo Stopping previous backend ^(PID %OLD_PID%^) to reset the demo data ...
taskkill /PID %OLD_PID% /F >nul
set /a TRIES=0
:wait_port_free
call :port_pid
if not defined OLD_PID exit /b 0
set /a TRIES+=1
if %TRIES% geq 15 (echo Error: port %PORT% is still in use. 1>&2 & exit /b 1)
ping -n 2 127.0.0.1 >nul
goto :wait_port_free
