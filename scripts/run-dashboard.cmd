@echo off
rem Start the backend + KVB dashboard on this laptop (Windows). Needs Java 25+ (https://adoptium.net).
rem   scripts\run-dashboard.cmd          only this laptop:   http://localhost:8080/operator/
rem   scripts\run-dashboard.cmd --share  also teammates on the same Wi-Fi (use your IP from "ipconfig")
setlocal
cd /d "%~dp0..\services\planb_backend"
where java >nul 2>nul || (echo Java 25 or newer is required: https://adoptium.net & exit /b 1)
set HOST=localhost
if "%~1"=="--share" (
  set HOST=0.0.0.0
  echo Sharing on your network. Teammates open http://YOUR-IP:8080/operator/  ^(find YOUR-IP with: ipconfig^)
)
echo Starting... first run downloads dependencies. Then open http://localhost:8080/operator/
call mvnw.cmd spring-boot:run -Dspring-boot.run.arguments="--server.address=%HOST%"
