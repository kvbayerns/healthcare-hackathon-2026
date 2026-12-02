@echo off
rem Create (or reset) a practice account for the app login on the running backend (Windows).
rem   scripts\create-practice-account.bat                                    praxis_demo / "Praxis Dr. Huber"
rem   scripts\create-practice-account.bat praxis_mueller "Praxis Dr. Mueller"
rem   scripts\create-practice-account.bat praxis_huber "Praxis Dr. Huber" praxis
rem The optional third argument sets the practice password; otherwise one is generated.
rem Short passwords require the demo backend option --insthealthcom.demo.allow-short-passwords=true.
rem Prompts for the staff password (from run-backend.bat). Do not commit or share credentials.
rem Repeat after every backend restart: the demo database is reset.
rem Backend address: BACKEND_URL (default: http://localhost:8080).
setlocal
set "USERNAME_ARG=%~1"
set "PRACTICE_ARG=%~2"
set "PRACTICE_PASSWORD_ARG=%~3"
if not defined USERNAME_ARG set "USERNAME_ARG=praxis_demo"
if not defined PRACTICE_ARG set "PRACTICE_ARG=Praxis Dr. Huber"
if not defined STAFF_AUTH_USERNAME set "STAFF_AUTH_USERNAME=staffdemo"
if not defined BACKEND_URL set "BACKEND_URL=http://localhost:8080"

where curl.exe >nul 2>nul || (echo Error: curl is required. 1>&2 & exit /b 1)

echo Creating practice account "%USERNAME_ARG%" as staff user "%STAFF_AUTH_USERNAME%" on %BACKEND_URL% ...
if defined PRACTICE_PASSWORD_ARG goto :specified_password
curl.exe -fsS --noproxy "*" --user "%STAFF_AUTH_USERNAME%" ^
  -H "Content-Type: application/json" ^
  -H "X-Requested-With: XMLHttpRequest" ^
  --data "{\"username\":\"%USERNAME_ARG%\",\"practiceName\":\"%PRACTICE_ARG%\"}" ^
  "%BACKEND_URL%/api/kvb/accounts"
goto :check_result

:specified_password
powershell.exe -NoProfile -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$password = Read-Host 'Staff password' -AsSecureString;" ^
  "$plain = [System.Net.NetworkCredential]::new('', $password).Password;" ^
  "$token = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($env:STAFF_AUTH_USERNAME + ':' + $plain));" ^
  "$headers = @{ Authorization = 'Basic ' + $token; 'X-Requested-With' = 'XMLHttpRequest' };" ^
  "$body = @{ username = $env:USERNAME_ARG; practiceName = $env:PRACTICE_ARG; password = $env:PRACTICE_PASSWORD_ARG } | ConvertTo-Json -Compress;" ^
  "Invoke-RestMethod -Method Post -Uri ($env:BACKEND_URL + '/api/kvb/accounts') -Headers $headers -ContentType 'application/json' -Body $body | ConvertTo-Json -Compress"

:check_result
if errorlevel 1 (
  echo.
  echo Error: request failed. Is the backend running and the staff password correct? 1>&2
  exit /b 1
)
echo.
echo Sign in to the app with the username and password above.
exit /b 0
