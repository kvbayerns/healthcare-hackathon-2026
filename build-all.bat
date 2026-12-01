@echo off
setlocal

set "ROOT=%~dp0"
set "APP_DIR=%ROOT%CrisisConnect-App\apps\mobile"
set "WEB_TARGET=%ROOT%services\status-backend\src\main\resources\META-INF\resources\app"

where flutter >nul 2>nul
if errorlevel 1 (
  echo Error: Flutter is required to build the app. 1>&2
  exit /b 1
)
where java >nul 2>nul
if errorlevel 1 (
  echo Error: Java is required to build the backend. 1>&2
  exit /b 1
)

echo == Building CrisisConnect for Android (debug APK) ==
cd /d "%APP_DIR%"
if errorlevel 1 goto :build_failed
call flutter pub get
if errorlevel 1 goto :build_failed
call flutter build apk --debug
if errorlevel 1 goto :build_failed

echo.
echo == Building CrisisConnect for web ==
call flutter build web --release --base-href /app/ --dart-define=API_BASE_URL=/ --dart-define=MESSAGES_FROM_BACKEND=true
if errorlevel 1 goto :build_failed
if exist "%WEB_TARGET%" rmdir /s /q "%WEB_TARGET%"
if errorlevel 1 goto :build_failed
mkdir "%WEB_TARGET%"
if errorlevel 1 goto :build_failed
xcopy "%APP_DIR%\build\web\*" "%WEB_TARGET%\" /E /I /Y >nul
if errorlevel 1 goto :build_failed

echo.
echo == Building the backend and dashboard ==
pushd "%ROOT%services\status-backend"
if errorlevel 1 goto :build_failed
call mvnw.cmd -B package -DskipTests
if errorlevel 1 (
  popd
  goto :build_failed
)
popd

echo.
echo All builds completed successfully.
exit /b 0

:build_failed
echo Error: build failed. 1>&2
exit /b 1
