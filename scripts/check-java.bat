@echo off
rem Helper for the other scripts: checks for Java 25+ (JAVA_HOME first, then PATH).
setlocal
set "JAVA_EXE=java"
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" set "JAVA_EXE=%JAVA_HOME%\bin\java.exe"
"%JAVA_EXE%" -version >nul 2>nul || (
  echo Error: Java 25 or newer is required: https://adoptium.net 1>&2
  exit /b 1
)
set "JAVA_VER="
for /f "tokens=3" %%v in ('call "%JAVA_EXE%" -version 2^>^&1 ^| findstr /i version') do if not defined JAVA_VER set "JAVA_VER=%%~v"
set JAVA_MAJOR=0
for /f "delims=.-" %%m in ("%JAVA_VER%") do set "JAVA_MAJOR=%%m"
if %JAVA_MAJOR% LSS 25 (
  echo Error: found Java %JAVA_VER%, but Java 25 or newer is required: https://adoptium.net 1>&2
  echo        If it is installed already, point JAVA_HOME at it. 1>&2
  exit /b 1
)
exit /b 0
