# Windows cheatsheet: local demo over USB

This is the shortest path after installing the [prerequisites](CONTRIBUTING.md#1-install-the-prerequisites)
and cloning the repository. It uses deliberately weak **demo-only** passwords, a local-only
backend and synthetic data. Do not expose this setup to a network or use real patient data.

1. In PowerShell, from the repository root, build the backend and Android debug APK.
   Skip this step if both have already been built and are up to date:

   ```powershell
   .\scripts\building-all.bat
   ```

2. In the same terminal, start the backend. The staff login is `staffdemo` / `demo`.
   Leave this terminal running:

   ```powershell
   $env:STAFF_AUTH_USERNAME = 'staffdemo'
   $env:STAFF_AUTH_PASSWORD = 'demo'
   java -jar .\services\planb_backend\target\planb-backend.jar --spring.profiles.active=demo --server.port=8080 --server.address=127.0.0.1 --insthealthcom.demo.allow-short-passwords=true
   ```

   Wait for the backend to finish starting. Open <http://localhost:8080/operator/> and
   sign in with the staff login. There is no password prompt at startup because the
   password is supplied through the environment variable. The script shortcut also skips
   its prompt when `STAFF_AUTH_PASSWORD` is already set.
3. Open a **second** PowerShell terminal in the repository root. Create the practice
   login `praxis_huber` / `praxis`; when prompted, enter the staff password `demo`:

   ```powershell
   .\scripts\create-practice-account.bat praxis_huber "Praxis Dr. Huber" praxis
   ```

   The short password works only because the backend was started with
   `--insthealthcom.demo.allow-short-passwords=true` in step 2. Passing passwords on the
   command line can expose them in shell history and process listings; use this only for
   disposable demo credentials.

4. Enable USB debugging on the Android phone, connect it via USB-C, unlock it and accept
   the authorization prompt. From the repository root in the second terminal:

   ```powershell
   adb devices
   adb install -r mobil\app\build\app\outputs\flutter-apk\app-debug.apk
   adb reverse tcp:8080 tcp:8080
   ```

   `adb devices` must show the phone as `device`. Open **Plan B**, enter
   `http://localhost:8080/` as **Server-Adresse** and sign in with `praxis_huber` /
   `praxis`. Keep the USB cable connected. See [USB-C setup](CONTRIBUTING.md#connect-the-app-to-the-backend-over-usb-c)
   for troubleshooting and device selection. If `adb install -r` fails because the existing
   app has an incompatible signature, uninstall it first; this deletes its local app data.

After restarting the backend, repeat the account-creation step. Stop the backend with
`Ctrl+C`; close its terminal to remove the demo password from that terminal's environment.
