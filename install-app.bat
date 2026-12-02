@echo off
setlocal

set "APK=%~dp0CrisisConnect-App\apps\mobile\build\app\outputs\flutter-apk\app-debug.apk"
set "PACKAGE=de.kvb.kvb_status_app"
set "ADB="

if not exist "%APK%" (
  echo Error: Debug APK not found. Run build-all.bat first. 1>&2
  exit /b 1
)

for /f "delims=" %%A in ('where adb 2^>nul') do if not defined ADB set "ADB=%%A"
if not defined ADB if defined ANDROID_HOME if exist "%ANDROID_HOME%\platform-tools\adb.exe" set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
if not defined ADB if defined ANDROID_SDK_ROOT if exist "%ANDROID_SDK_ROOT%\platform-tools\adb.exe" set "ADB=%ANDROID_SDK_ROOT%\platform-tools\adb.exe"
if not defined ADB (
  echo Error: adb not found. Add Android platform-tools to PATH or set ANDROID_HOME. 1>&2
  exit /b 1
)

call "%ADB%" get-state
if errorlevel 1 (
  echo Error: Connect and authorize one Android device, or set ANDROID_SERIAL. 1>&2
  exit /b 1
)

set "PACKAGE_LIST=%TEMP%\crisisconnect-packages-%RANDOM%-%RANDOM%.txt"
if exist "%PACKAGE_LIST%" (
  echo Error: Temporary package list already exists. Try again. 1>&2
  exit /b 1
)
call "%ADB%" shell pm list packages "%PACKAGE%" > "%PACKAGE_LIST%"
if errorlevel 1 (
  del "%PACKAGE_LIST%"
  echo Error: Could not query installed packages. 1>&2
  exit /b 1
)
findstr /x /c:"package:%PACKAGE%" "%PACKAGE_LIST%" >nul
set "FOUND=%ERRORLEVEL%"
del "%PACKAGE_LIST%"
if not "%FOUND%"=="0" if not "%FOUND%"=="1" (
  echo Error: Could not check installed packages. 1>&2
  exit /b 1
)
if "%FOUND%"=="0" (
  echo Uninstalling %PACKAGE% and removing its local data...
  call "%ADB%" uninstall "%PACKAGE%"
  if errorlevel 1 (
    echo Error: Could not uninstall the existing app. 1>&2
    exit /b 1
  )
) else (
  echo App is not installed; installing fresh.
)

echo Installing debug APK...
call "%ADB%" install "%APK%"
if errorlevel 1 (
  echo Error: Could not install the debug APK. 1>&2
  exit /b 1
)
echo Installation completed successfully.
exit /b 0
