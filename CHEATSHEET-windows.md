# Windows cheatsheet: local demo over USB-C, WLAN, or emulator

This is the shortest path after installing the [prerequisites](CONTRIBUTING.md#1-install-the-prerequisites)
and cloning the repository. It uses deliberately weak **demo-only** passwords and synthetic
data. Never use real patient data.

Choose how the app reaches the backend:

- **USB-C:** the backend only listens on this computer; the phone reaches it through the cable
  (`adb reverse`). Recommended, works on any network.
- **WLAN:** the backend listens on the network; phone and computer must be in the **same
  trusted network**. Recommended: the computer's own **Windows mobile hotspot** (works even
  when the venue Wi-Fi isolates devices from each other, see step 5). Otherwise your phone
  hotspot or home Wi-Fi, not a guest or public network. Traffic is unencrypted HTTP, and anyone
  in that network can reach the dashboard and try the weak demo passwords.

For a physical phone, a USB cable is needed once to install the app. An emulator does not
need a phone or USB cable.

1. In PowerShell, from the repository root, build the backend and Android debug APK.
   Skip this step if both have already been built and are up to date:

   ```powershell
   .\scripts\building-all.bat
   ```

2. In the same terminal, start the backend. The staff login is `staffdemo` / `demo`.
   Leave this terminal running.

   **USB-C or emulator** (backend only listens on this computer):

   ```powershell
   $env:STAFF_AUTH_USERNAME = 'staffdemo'
   $env:STAFF_AUTH_PASSWORD = 'demo'
   java -jar .\services\planb_backend\target\planb-backend.jar --spring.profiles.active=demo --server.port=8080 --server.address=127.0.0.1 --insthealthcom.demo.allow-short-passwords=true
   ```

   **WLAN** (all network interfaces): same commands, but with `--server.address=0.0.0.0`:

   ```powershell
   $env:STAFF_AUTH_USERNAME = 'staffdemo'
   $env:STAFF_AUTH_PASSWORD = 'demo'
   java -jar .\services\planb_backend\target\planb-backend.jar --spring.profiles.active=demo --server.port=8080 --server.address=0.0.0.0 --insthealthcom.demo.allow-short-passwords=true
   ```

   If the Windows firewall asks whether Java may communicate, allow it. Do not switch a shared
   venue or public WLAN to the *Private* profile just for the demo; that loosens the firewall
   for all devices in that network.

   Wait for the backend to finish starting. Open <http://localhost:8080/operator/> and
   sign in with the staff login. There is no password prompt at startup because the
   password is supplied through the environment variable. The script shortcut
   (`scripts\run-backend.bat`, with `--share` for WLAN) also skips its prompt when
   `STAFF_AUTH_PASSWORD` is already set.

3. Open a **second** PowerShell terminal in the repository root. Create the practice
   login `praxis_huber` / `praxis`; when prompted, enter the staff password `demo`:

   ```powershell
   .\scripts\create-practice-account.bat praxis_huber "Praxis Dr. Huber" praxis
   ```

   The short password works only because the backend was started with
   `--insthealthcom.demo.allow-short-passwords=true` in step 2. Passing passwords on the
   command line can expose them in shell history and process listings; use this only for
   disposable demo credentials.

4. Choose a physical Android phone or an Android emulator.

   **Option A: Android phone over USB**

   Enable USB debugging, connect the phone via USB-C, unlock it and accept the authorization
   prompt. From the repository root in the second terminal:

   ```powershell
   adb devices
   adb install -r mobil\app\build\app\outputs\flutter-apk\app-debug.apk
   ```

   `adb devices` must show the phone as `device`. If `adb install -r` fails because the
   existing app has an incompatible signature, uninstall it first; this deletes its local
   app data.

   ```powershell
   adb uninstall de.kvb.kvb_status_app
   adb install mobil\app\build\app\outputs\flutter-apk\app-debug.apk
   ```

   **Option B: Android emulator**

   Create an Android Virtual Device first, if needed; see
   [Android emulator setup](CONTRIBUTING.md#on-an-android-emulator). In the second terminal,
   list the available emulators:

   ```powershell
   flutter emulators
   ```

   Start one using its emulator ID (for example, `planb_pixel8pro`):

   ```powershell
   flutter emulators --launch planb_pixel8pro
   ```

   Wait for Android to finish booting and leave the emulator window open. List running
   devices and note the emulator's device ID (for example, `emulator-5554`):

   ```powershell
   flutter devices
   ```

   From the repository root, enter the app directory. If the terminal is already in
   `mobil\app`, skip this command:

   ```powershell
   cd mobil\app
   ```

   Run the app, replacing `emulator-5554` with the device ID from `flutter devices`:

   ```powershell
   flutter run -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
   ```

   The emulator reaches the backend on the same computer through `10.0.2.2`. In Plan B,
   check that **Server-Adresse** is `http://10.0.2.2:8080/` and sign in with
   `praxis_huber`. Neither `--share` nor `adb reverse` is needed.

5. Connect a physical phone to the backend:

   **USB-C:** keep the cable connected and forward the phone's port 8080 to the computer:

   ```powershell
   adb reverse tcp:8080 tcp:8080
   adb reverse --list
   ```

   The list must include `tcp:8080 tcp:8080`. Open **Plan B**, enter
   `http://localhost:8080/` as **Server-Adresse** and sign in with `praxis_huber`. Repeat
   `adb reverse` after reconnecting the cable. See
   [USB-C setup](CONTRIBUTING.md#connect-the-app-to-the-backend-over-usb-c) for troubleshooting
   and device selection.

   **WLAN via the computer's mobile hotspot (recommended):** the USB cable can be removed.

   1. On the computer, open *Settings → Network & Internet → Mobile hotspot*
      (German: *Einstellungen → Netzwerk und Internet → Mobiler Hotspot*), share the
      connection from **WLAN** and turn the hotspot on. The computer stays connected to its
      WLAN for internet access.
   2. Connect the phone to the hotspot network shown there (network name and password are on
      that page, or scan the QR code shown there).
   3. Find the computer's hotspot address:

      ```powershell
      ipconfig
      ```

      It is the IPv4 address of the adapter *LAN-Verbindung\** (English Windows:
      *Local Area Connection\**) in the `192.168.137.x` range, usually `192.168.137.1`.
   4. On the phone, open `http://192.168.137.1:8080/operator/` in the browser to check the
      connection. Then open **Plan B**, enter `http://192.168.137.1:8080/` as
      **Server-Adresse** and sign in with `praxis_huber`.

   The backend does not need to be restarted when the hotspot is turned on. Turn the hotspot
   off after the demo.

   **WLAN via a shared network** (home Wi-Fi or phone hotspot that both devices join): use the
   **IPv4 address** of the computer's WLAN adapter from `ipconfig` (German Windows:
   *Drahtlos-LAN-Adapter WLAN → IPv4-Adresse*), e.g. `192.168.1.20`, not the address of a VPN,
   Docker or WSL adapter. Test `http://192.168.1.20:8080/operator/` in the phone's browser, then
   enter `http://192.168.1.20:8080/` as **Server-Adresse**. Do not enter `0.0.0.0` or
   `localhost` here.

   If the dashboard opens on the computer under its WLAN address but not on the phone, the
   WLAN most likely isolates devices from each other (client isolation, common in venue, event,
   guest and public networks; `ping <phone-ip>` from the computer gets no reply). Nothing on
   the computer can change that: use the computer's mobile hotspot or USB-C instead. Otherwise
   check that the backend was started with `--server.address=0.0.0.0`, that Java is allowed
   through the firewall, and that no VPN is active on the computer or phone.

After restarting the backend, repeat the account-creation step (step 3). Stop the backend with
`Ctrl+C`; close its terminal to remove the demo password from that terminal's environment.
