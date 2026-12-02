@echo off
rem Build everything for the local Plan B demo (Windows):
rem   1. Backend (Spring Boot) incl. Angular operator dashboard
rem        -> services\planb_backend\target\planb-backend.jar
rem   2. Practice app (Flutter), Android debug APK
rem        -> mobil\app\build\app\outputs\flutter-apk\app-debug.apk
rem
rem   scripts\building-all.bat            build backend and app
rem   scripts\building-all.bat --no-app   backend only (no Flutter needed)
rem
rem Needs Java 25+, Node.js + npm, and Flutter for the app. Tests are skipped; see CONTRIBUTING.md.
rem The APK is a debug build on purpose: Android release builds only allow HTTPS, the local demo uses HTTP.
rem The app's server address is pre-filled with API_BASE_URL (default http://localhost:8080/, which works
rem over USB with adb reverse, see install-android-app.bat). It can be changed on the login screen.
setlocal
set "ROOT=%~dp0.."
set "BACKEND=%ROOT%\services\planb_backend"
set "APP=%ROOT%\mobil\app"
set BUILD_APP=1
if /i "%~1"=="--no-app" set BUILD_APP=
if not "%~1"=="" if /i not "%~1"=="--no-app" (
  echo Unknown option: %~1 1>&2
  exit /b 1
)

call "%~dp0check-java.bat" || exit /b 1
where node >nul 2>nul || (echo Error: Node.js is required to build the operator dashboard: https://nodejs.org 1>&2 & exit /b 1)
where npm >nul 2>nul || (echo Error: npm is required to build the operator dashboard. 1>&2 & exit /b 1)
if defined BUILD_APP (
  where flutter >nul 2>nul || (
    echo Error: Flutter is required to build the app: https://docs.flutter.dev/get-started/install 1>&2
    echo        Use "scripts\building-all.bat --no-app" to build the backend only. 1>&2
    exit /b 1
  )
)

echo === [1/2] Backend + operator dashboard ===
pushd "%BACKEND%" || exit /b 1
call mvnw.cmd -B -DskipTests package
if errorlevel 1 (popd & goto :failed)
popd

if not defined BUILD_APP goto :done

echo.
echo === [2/2] Practice app (Android debug APK) ===
if not defined API_BASE_URL set "API_BASE_URL=http://localhost:8080/"
pushd "%APP%" || exit /b 1
call flutter pub get
if errorlevel 1 (popd & goto :failed)
call flutter build apk --debug --dart-define=API_BASE_URL=%API_BASE_URL% --dart-define=MESSAGES_FROM_BACKEND=true
if errorlevel 1 (popd & goto :failed)
popd

:done
echo.
echo Build finished.
echo   Backend: services\planb_backend\target\planb-backend.jar   (start: scripts\run-backend.bat)
if defined BUILD_APP echo   App:     mobil\app\build\app\outputs\flutter-apk\app-debug.apk   (install: scripts\install-android-app.bat)
exit /b 0

:failed
echo.
echo Error: build failed. 1>&2
exit /b 1
