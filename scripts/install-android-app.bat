@echo off
rem Replace the practice app on a connected Android device with the freshly built debug APK (Windows).
rem   scripts\install-android-app.bat                     USB device (enable USB debugging, accept the prompt)
rem   scripts\install-android-app.bat 192.168.1.20:5555   connect via adb over Wi-Fi first
rem With several devices connected, set ANDROID_SERIAL to choose one (see "adb devices").
rem Uninstalling removes the app's saved data (server address, login). Build first: scripts\building-all.bat
setlocal
set "APK=%~dp0..\mobil\app\build\app\outputs\flutter-apk\app-debug.apk"
set "PACKAGE=de.kvb.kvb_status_app"
set "ADB="

if not exist "%APK%" (
  echo Error: debug APK not found. Run scripts\building-all.bat first. 1>&2
  exit /b 1
)

for /f "delims=" %%A in ('where adb 2^>nul') do if not defined ADB set "ADB=%%A"
if not defined ADB if defined ANDROID_HOME if exist "%ANDROID_HOME%\platform-tools\adb.exe" set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
if not defined ADB if defined ANDROID_SDK_ROOT if exist "%ANDROID_SDK_ROOT%\platform-tools\adb.exe" set "ADB=%ANDROID_SDK_ROOT%\platform-tools\adb.exe"
if not defined ADB if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if not defined ADB (
  echo Error: adb not found. Install Android SDK platform-tools and add them to PATH or set ANDROID_HOME. 1>&2
  exit /b 1
)

if not "%~1"=="" (
  "%ADB%" connect "%~1"
  if errorlevel 1 exit /b 1
)

"%ADB%" get-state >nul 2>nul
if errorlevel 1 (
  "%ADB%" devices
  echo Error: connect and authorize exactly one Android device, or set ANDROID_SERIAL. 1>&2
  exit /b 1
)

"%ADB%" shell pm list packages "%PACKAGE%" | findstr /r /c:"^package:%PACKAGE%.$" /c:"^package:%PACKAGE%$" >nul
if errorlevel 1 (
  echo App is not installed yet; installing fresh.
) else (
  echo Uninstalling %PACKAGE% and its local data...
  "%ADB%" uninstall "%PACKAGE%" || (echo Error: could not uninstall the existing app. 1>&2 & exit /b 1)
)

echo Installing debug APK...
"%ADB%" install "%APK%" || (echo Error: could not install the debug APK. 1>&2 & exit /b 1)

rem Lets the app reach the backend on this computer as http://localhost:8080/ while connected via USB.
"%ADB%" reverse tcp:8080 tcp:8080 >nul 2>nul && echo USB: device localhost:8080 now forwards to this computer's backend.
echo Done. Open the app; use http://localhost:8080/ (USB) or http://YOUR-IP:8080/ (Wi-Fi, run-backend.bat --share) as server address.
exit /b 0
