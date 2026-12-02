@echo off
rem Create (or reset) a practice account for the app login on the running backend (Windows).
rem   scripts\create-practice-account.bat                                    praxis_demo / "Praxis Dr. Huber"
rem   scripts\create-practice-account.bat praxis_mueller "Praxis Dr. Mueller"
rem Prompts for the staff password (from run-backend.bat). The response contains the generated
rem practice password; use it in the app and do not commit or share it.
rem Repeat after every backend restart: the demo database is reset.
rem Backend address: BACKEND_URL (default: http://localhost:8080).
setlocal
set "USERNAME_ARG=%~1"
set "PRACTICE_ARG=%~2"
if not defined USERNAME_ARG set "USERNAME_ARG=praxis_demo"
if not defined PRACTICE_ARG set "PRACTICE_ARG=Praxis Dr. Huber"
if not defined STAFF_AUTH_USERNAME set "STAFF_AUTH_USERNAME=staffdemo"
if not defined BACKEND_URL set "BACKEND_URL=http://localhost:8080"

where curl.exe >nul 2>nul || (echo Error: curl is required. 1>&2 & exit /b 1)

echo Creating practice account "%USERNAME_ARG%" as staff user "%STAFF_AUTH_USERNAME%" on %BACKEND_URL% ...
curl.exe -fsS --noproxy "*" --user "%STAFF_AUTH_USERNAME%" ^
  -H "Content-Type: application/json" ^
  -H "X-Requested-With: XMLHttpRequest" ^
  --data "{\"username\":\"%USERNAME_ARG%\",\"practiceName\":\"%PRACTICE_ARG%\"}" ^
  "%BACKEND_URL%/api/kvb/accounts"
if errorlevel 1 (
  echo.
  echo Error: request failed. Is the backend running and the staff password correct? 1>&2
  exit /b 1
)
echo.
echo Sign in to the app with the username and password above.
exit /b 0
