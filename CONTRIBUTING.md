# Contributing to Plan B

This guide walks you through setting up a developer machine from scratch on
**Windows** or **Linux/macOS**, building all parts, and running the local demo.
Do every step yourself; nothing here installs software automatically.

Plan B consists of:

| Part | Folder | Technology |
|---|---|---|
| Backend + KVB operator dashboard | [`services/planb_backend`](services/planb_backend) + [`services/operator-frontend`](services/operator-frontend) | Spring Boot (Java 25), Angular; the Maven build also builds the dashboard |
| Practice app | [`mobil/app`](mobil/app) | Flutter (Android, iOS, web) |
| API contracts | [`contracts`](contracts) | OpenAPI |

Local demo mode uses an in-memory H2 database with synthetic data. **All demo data
and accounts are lost when the backend stops.** The production profile uses PostgreSQL
and never loads demo data. Docker and a separate database are not needed for the local
demo. Never use real patient data or production credentials.

**Shortest path:** install the prerequisites (step 1), start the backend with the
script in [step 4](#script-shortcuts) (no separate build needed), create a practice
account (step 5) and run the app (step 6).
For a quick Windows demo over USB-C, WLAN, or an emulator, see the
[Windows cheatsheet](CHEATSHEET-windows.md).

## 1. Install the prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | everything |
| Java JDK (e.g. Eclipse Temurin) | **25 or 26** for both builds | backend requires 25+; Android's Gradle wrapper supports up to 26 |
| Node.js + npm | **26.13.1 recommended** (includes npm 11.20.0, as in CI); also 22.22.3–22.x or 24.15.0–24.x with **npm 11.20.0 or newer** | operator dashboard (built by Maven) |
| Flutter SDK | 3.47.9 (as in CI, Dart 3.13.7 or newer); Android build also verified with 3.50.1 | practice app |
| Android SDK incl. command-line tools and platform-tools (`adb`); Android Studio optional | current | Android app on emulator or phone |
| Docker (Desktop) | current | optional: backend in Docker, local Keycloak (OIDC), backend tests |
| curl | any | creating practice accounts (built into Windows 10+ and macOS) |
| Xcode | current | optional, macOS only: iOS simulator / iPhone |

You also need an internet connection for the first dependency download and for the
dashboard's map library, tiles and fonts.

### Windows

The `winget` commands are optional shortcuts; you can also use the installers from the linked websites.
Run the verification commands below in a **new** terminal after installation so `PATH` changes take effect.

1. **Git:** <https://git-scm.com/download/win> or `winget install Git.Git`.
   Git Bash is included and useful for the `*.sh` scripts.
   Verify with `git --version`.
2. **Java 25:** <https://adoptium.net> (Temurin 25, select "Set JAVA_HOME" in the installer) or
   `winget install EclipseAdoptium.Temurin.25.JDK`.
   Verify with `java -version` and `javac -version`; use JDK 25 or 26 for both builds.
3. **Node.js 26.13.1** (includes npm 11.20.0). Choose one option:
   - **Without nvm:** download and run the Windows installer (`.msi`) for v26.13.1 from
     <https://nodejs.org/en/download> (or <https://nodejs.org/dist/v26.13.1/>).
   - **With [nvm-windows](https://github.com/coreybutler/nvm-windows)** (useful if you need
     several Node versions): uninstall any Node.js installed with the installer first, then
     install nvm-windows from its releases page (or `winget install CoreyButler.NVMforWindows`).
     In a new terminal, from the repository root:

     ```bat
     nvm install 26.13.1
     nvm use 26.13.1
     node --version
     npm --version
     scripts\building-all.bat
     ```

     `nvm use` creates a symbolic link; if it fails with a permission error, run it in a terminal
     **run as administrator** or enable Windows *Developer Mode*. Switch back to another installed
     version at any time with `nvm use <version>`; global npm packages are per Node version.

   Verify in a new terminal: `node --version` shows `v26.13.1` and `npm --version` shows `11.20.0`.
   If you use another supported Node version whose npm is older than 11.20.0, update npm with
   `npm install -g npm@11.20.0` (in a terminal **run as administrator** if Node.js is installed
   under `C:\Program Files`; not needed with nvm). If npm cannot replace itself (`EPERM`), run
   `npx -y npm@11.20.0 install -g npm@11.20.0` instead. See
   [why npm 11.20.0 is required](#why-npm-11200-is-required).
4. **Flutter:** download the Windows zip from <https://docs.flutter.dev/get-started/install/windows>,
   extract it to a path without spaces (e.g. `C:\dev\flutter`) and add `C:\dev\flutter\bin` to the
   user `PATH` (*Settings → System → About → Advanced system settings → Environment Variables*).
   Verify with `flutter --version` and `dart --version`; compare with the versions above.
5. **Android SDK (choose one; Android Studio is optional):**
   - **With Android Studio:** <https://developer.android.com/studio> or
     `winget install Google.AndroidStudio`. Start it once and install, via *SDK Manager*,
     the **Android SDK**, **SDK Platform-Tools**, **SDK Command-line Tools** and a system
     image if you want an emulator. Verify the IDE version via *Help → About*.
   - **Command-line tools only:** download the Windows zip from
     <https://developer.android.com/studio#command-line-tools-only>.
     Extract its contents into `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest` so that
     `latest` directly contains `bin`, `lib`, `NOTICE.txt` and `source.properties`.
     The executable must be at
     `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest\bin\sdkmanager.bat`,
     **not** `cmdline-tools\bin` or `cmdline-tools\latest\cmdline-tools\bin`.
     Keep any existing SDK components; do not replace the entire SDK directory.

   For either option, set the user environment variable `ANDROID_HOME` to
   `%LOCALAPPDATA%\Android\Sdk` (or your actual SDK location) and add
   `%ANDROID_HOME%\platform-tools` and `%ANDROID_HOME%\cmdline-tools\latest\bin`
   to the user `PATH`. Open a **new Command Prompt** and verify:

   ```bat
   sdkmanager.bat --version
   sdkmanager.bat --install "platform-tools" "platforms;android-36" "build-tools;36.0.0"
   adb version
   flutter doctor --android-licenses
   flutter doctor -v
   ```

   Accept the Android licenses interactively. The Android toolchain check should pass;
   if Flutter requests another SDK platform or build-tools version, install that version
   with `sdkmanager.bat` too. If it reports `cmdline-tools component is missing`, check
   the extraction layout above and that `ANDROID_HOME` points to the SDK root, not
   the command-line tools directory.
6. **Docker Desktop (optional):** <https://www.docker.com/products/docker-desktop/> or
   `winget install Docker.DockerDesktop`.
   Start Docker Desktop, then run `docker --version` to check the CLI and `docker info`
   to confirm that the Docker engine is running.

Open a **new** terminal afterwards so the `PATH` changes take effect.

### macOS

With [Homebrew](https://brew.sh):

```bash
brew install git
brew install --cask temurin@25 flutter android-studio
brew install --cask docker          # optional
```

For Node.js see [Node.js on macOS and Linux](#nodejs-on-macos-and-linux).

For iOS also install Xcode from the App Store, then run
`sudo xcodebuild -runFirstLaunch` and `sudo gem install cocoapods` (or `brew install cocoapods`).
Start Android Studio once and install the Android SDK, Platform-Tools and Command-line Tools
via *SDK Manager*. Add to `~/.zshrc`:

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$PATH:$ANDROID_HOME/platform-tools"
```

### Linux (Debian/Ubuntu)

```bash
sudo apt update
sudo apt install -y git curl unzip xz-utils zip libglu1-mesa
```

- **Java 25:** install Temurin 25 from the [Adoptium apt repository](https://adoptium.net/installation/linux/)
  (`sudo apt install temurin-25-jdk`) or with [SDKMAN!](https://sdkman.io) (`sdk install java 25-tem`).
- **Node.js 26.13.1:** see [Node.js on macOS and Linux](#nodejs-on-macos-and-linux) below;
  distribution packages are often too old.
- **Flutter:** follow <https://docs.flutter.dev/get-started/install/linux> (tar archive or `sudo snap install flutter --classic`).
- **Android Studio:** <https://developer.android.com/studio> (or `sudo snap install android-studio --classic`);
  install the SDK, Platform-Tools and Command-line Tools via *SDK Manager*. Add to `~/.bashrc`:

  ```bash
  export ANDROID_HOME="$HOME/Android/Sdk"
  export PATH="$PATH:$ANDROID_HOME/platform-tools"
  ```
- **Docker (optional):** <https://docs.docker.com/engine/install/>; add yourself to the `docker` group.
- For a USB-connected Android phone, your user may need to be in the `plugdev` group.

### Node.js on macOS and Linux

Install Node.js 26.13.1 (includes npm 11.20.0). Choose one option:

- **With [nvm](https://github.com/nvm-sh/nvm)** (recommended; install nvm with the script from its
  README, then open a new terminal). From the repository root:

  ```bash
  nvm install 26.13.1
  nvm use 26.13.1
  node --version
  npm --version
  ```

- **Without nvm:** the installer or binary archive for v26.13.1 from
  <https://nodejs.org/en/download>, `brew install node@26` on macOS (if the formula is not
  linked, follow `brew info node@26`), or the
  [NodeSource packages](https://github.com/nodesource/distributions) for Node 26 on Linux.

Verify: `node --version` shows `v26.13.1` (with Homebrew/NodeSource another 26.x) and
`npm --version` shows `11.20.0` or newer. If npm is older, run `npm install -g npm@11.20.0`
(no `sudo` with nvm or Homebrew). See [why npm 11.20.0 is required](#why-npm-11200-is-required).

### All systems: finish the setup

```bash
flutter doctor --android-licenses   # accept the Android licenses
flutter doctor                      # fix everything it reports for the platforms you need
```

For Android-only development, missing **Chrome**, **Visual Studio** (the Windows desktop
C++ toolchain, not VS Code), or **Android Studio** can be ignored once the **Android
toolchain** check passes. Android Studio is not required when using the command-line
SDK tools. For web development with the installed Edge browser, use `flutter run -d edge`.

Check the versions:

```bash
git --version
java -version        # 25 or newer
node --version
npm --version        # 11.20.0 or newer
flutter --version
adb version
docker --version     # optional
```

### Behind a company proxy

The project only uses public repositories (Maven Central, registry.npmjs.org, pub.dev,
Google/Maven for Android). Each npm project contains an `.npmrc` that pins the public npm
registry, so a company registry in your user `.npmrc` (e.g. Artifactory) is ignored for this
repository. Only the proxy needs to be configured, per tool:

| Tool | Proxy configuration |
|---|---|
| npm, Flutter/pub, curl, Docker builds | environment variables `HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY` (include `localhost,127.0.0.1`) |
| Maven (`mvnw`) | `<proxies>` section in `~/.m2/settings.xml` (Windows: `%USERPROFILE%\.m2\settings.xml`); Maven ignores the environment variables |
| Gradle (Android build) | `systemProp.http(s).proxyHost`/`proxyPort` in `~/.gradle/gradle.properties` |

Check your user `.npmrc` (`npm config list`) for settings that break public downloads:

- `cafile=...` **replaces** Node's public CA list with the given file, so registry.npmjs.org fails
  with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`. Remove the `cafile` line and set the environment
  variable `NODE_EXTRA_CA_CERTS` to the same file instead; it **adds** the company certificates,
  so company and public registries both work.
- `ignore-scripts=true` is fine; the Maven build runs the required steps explicitly. When you run
  `npm start`, `npm test` or `npm run build` by hand, run `npm run generate:api` first.

If your proxy inspects TLS traffic, also import its root certificate into the Java truststore
used by Maven/Gradle.

## 2. Get the repository

```bash
git clone https://github.com/kvbayerns/healthcare-hackathon-2026.git
cd healthcare-hackathon-2026
```

All following commands start in the repository root.

## 3. Build

The first build downloads all dependencies and takes several minutes. The commands below
show the steps performed by `scripts\building-all.bat`; run them from the repository root
and stop if a command fails.

### Build manually

**Windows (PowerShell):**

```powershell
java -version
node --version
npm --version
flutter --version                  # only needed for the app

cd services\planb_backend
.\mvnw.cmd -B "-DskipTests" package
cd ..\..

cd mobil\app
flutter pub get
flutter build apk --debug --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
cd ..\..
```

`mvnw.cmd` is the repository's Maven wrapper, not the build-all script. Maven installs
the operator-client and dashboard npm dependencies, merges the server contracts, generates
the APIs, builds the Angular dashboard and packages it in the backend jar. `-DskipTests`
skips running tests. To build only the backend and dashboard, omit the Flutter commands.
Replace the `API_BASE_URL` value if you want a different pre-filled server address.
Flutter may install additional Android SDK components during the first APK build.

**Linux/macOS:**

```bash
(cd services/planb_backend && ./mvnw -B -DskipTests package)
(cd mobil/app && flutter pub get && flutter build apk --debug \
  --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true)
```

### Windows build script shortcut

```bat
scripts\building-all.bat            :: backend + dashboard + Android debug APK
scripts\building-all.bat --no-app   :: backend + dashboard only (no Flutter needed)
```

The script uses `API_BASE_URL` from the environment if set; otherwise it defaults to
`http://localhost:8080/`.

The Android build uses Gradle 9.5.0 and Android Gradle Plugin 9.1.1. Flutter 3.50.1
warns that support for this AGP version and the Kotlin plugin will be dropped in a future
release; these warnings do not prevent the debug APK build.

Results:

- `services/planb_backend/target/planb-backend.jar` – backend incl. dashboard
- `mobil/app/build/app/outputs/flutter-apk/app-debug.apk` – Android app

The app is built as a **debug** APK on purpose: Android release builds only allow HTTPS,
and the local demo uses plain HTTP. `API_BASE_URL` only pre-fills the server address on the
login screen; it can be changed there without rebuilding.

## 4. Start the backend

There are no default staff credentials; you choose them for each start.

### Start manually for access over Wi-Fi

Build the backend first (step 3). On the backend computer, start it from the repository root:

**Windows (PowerShell):**

```powershell
$env:STAFF_AUTH_USERNAME = 'staffdemo'
$password = Read-Host 'Choose a staff password' -AsSecureString
$env:STAFF_AUTH_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
java -jar .\services\planb_backend\target\planb-backend.jar --server.address=0.0.0.0
```

**Linux/macOS (bash):**

```bash
export STAFF_AUTH_USERNAME=staffdemo
read -r -s -p 'Choose a staff password: ' STAFF_AUTH_PASSWORD; echo
export STAFF_AUTH_PASSWORD
java -jar services/planb_backend/target/planb-backend.jar --server.address=0.0.0.0
```

`0.0.0.0` makes the backend listen on all network interfaces; it is **not** the address
to enter on the phone. Find the backend computer's Wi-Fi IPv4 address (on Windows, run
`ipconfig` in another terminal and look under the Wi-Fi adapter). If it is, for example,
`192.168.1.20`, use `http://192.168.1.20:8080/` as the app's server address.
The phone and computer must be on the same network, and the firewall must allow Java
through on port 8080.

Open <http://localhost:8080/operator/> on the backend computer and sign in with the staff
credentials. Leave the backend terminal running; stop it with `Ctrl+C`. The password remains
in that terminal's environment until it is closed or removed (`Remove-Item Env:\STAFF_AUTH_PASSWORD`
in PowerShell, `unset STAFF_AUTH_PASSWORD` in bash).

**Security:** This exposes unencrypted HTTP and credentials on the network. Use only a
trusted network and synthetic data.

Venue, event, guest and public Wi-Fi networks often isolate devices from each other (client
isolation): the dashboard opens on the backend computer under its Wi-Fi address, but not on the
phone. In that case, turn on the backend computer's own hotspot (Windows: *Settings → Network &
Internet → Mobile hotspot*) and connect the phone to it; the computer is then usually reachable
at `192.168.137.1` (check with `ipconfig`), so the app's server address is
`http://192.168.137.1:8080/`. See the [Windows cheatsheet](CHEATSHEET-windows.md) for the steps.

For access only from the backend computer (including a phone using `adb reverse`), replace
`--server.address=0.0.0.0` with `--server.address=127.0.0.1`.

### Script shortcuts

**Windows:**

```bat
scripts\run-backend.bat             :: only this computer
scripts\run-backend.bat --share     :: also phones/teammates on the same trusted network
scripts\run-backend.bat --docker    :: build and run in Docker instead (no local Java/Node build)
scripts\run-backend.bat --oidc      :: also start a local Keycloak and enable OIDC sign-in (needs Docker)
```

The script uses the staff user `staffdemo` (override with `STAFF_AUTH_USERNAME`) and asks for a
password unless `STAFF_AUTH_PASSWORD` is set. With `--share` it prints your network address.

Without a prior build (step 3), `run-dashboard.cmd` starts the backend with
`mvnw spring-boot:run`. In PowerShell:

```powershell
$env:STAFF_AUTH_USERNAME = 'staffdemo'
$securePassword = Read-Host 'Staff password' -AsSecureString
$env:STAFF_AUTH_PASSWORD = [System.Net.NetworkCredential]::new('', $securePassword).Password
.\scripts\run-dashboard.cmd           # or: .\scripts\run-dashboard.cmd --share
```

**Linux/macOS:**

```bash
export STAFF_AUTH_USERNAME=staffdemo
read -r -s -p 'Staff password: ' STAFF_AUTH_PASSWORD; echo
export STAFF_AUTH_PASSWORD
./scripts/run-dashboard.sh            # or: ./scripts/run-dashboard.sh --share
```

`run-dashboard.sh` also starts the backend with `mvnw spring-boot:run` and does not need
step 3. On macOS's default zsh, run `bash` first. The password prompt keeps the password
out of shell history. The first start downloads dependencies and may take a few minutes.

The same security precautions above apply to `--share`. For Docker, allow Docker through
the firewall if necessary.

### Open the dashboard

Open <http://localhost:8080/operator/> and sign in with `staffdemo` and the staff password.
Use **Crisis map** in the navigation to open the live map. If the dashboard cannot load,
check the backend terminal for startup errors. For compatibility, `/` and `/v2` (or `/v2/`)
redirect to the Angular dashboard at `/operator/`.

### Optional: OIDC sign-in with a local Keycloak

To use Keycloak OIDC in `/operator/`, start the local demo realm (needs Docker) and enable the
runtime configuration before starting the backend (on Windows, `scripts\run-backend.bat --oidc`
does this for you):

```bash
docker compose --project-name planb-oidc-demo -f infra/local/oidc/compose.yaml up -d
export OPERATOR_OIDC_ENABLED=true
export OPERATOR_OIDC_AUTHORITY=http://localhost:8180/realms/kvb-demo
export OPERATOR_OIDC_CLIENT_ID=operator-web
export OPERATOR_OIDC_ISSUER_URI=http://localhost:8180/realms/kvb-demo
export OPERATOR_OIDC_JWK_SET_URI=http://localhost:8180/realms/kvb-demo/protocol/openid-connect/certs
export OPERATOR_OIDC_AUDIENCE=operator-api
./scripts/run-dashboard.sh
```

Sign in to the dashboard with the synthetic local account `operatordemo` /
`operator-demo-password`. This realm is for local testing only; never use its credentials in
production. OIDC sign-out applies to `/operator/`. Stop the local identity provider with
`docker compose --project-name planb-oidc-demo -f infra/local/oidc/compose.yaml down --volumes`.

### Production

For HTTPS and the PostgreSQL production profile, see the
[Azure deployment guide](docs/azure-container-apps-deployment.md) and the
[practice app](mobil/app/README.md#2-connect-it-to-the-dashboard--backend) instructions.

## 5. Create a practice account

The practice app logs in with its own account, created by a staff user. Repeat this after
every backend restart. Leave the backend running and open a **second terminal** on the
backend computer.

### Create an account manually

**Windows (PowerShell):**

```powershell
$staff = Get-Credential -UserName 'staffdemo' -Message 'Enter the staff password from step 4'
$basic = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(
    "$($staff.UserName):$($staff.GetNetworkCredential().Password)"))
$headers = @{ Authorization = "Basic $basic"; 'X-Requested-With' = 'XMLHttpRequest' }
$body = @{ username = 'praxis_demo'; practiceName = 'Praxis Dr. Huber' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri 'http://localhost:8080/api/kvb/accounts' `
    -Headers $headers -ContentType 'application/json' -Body $body
Remove-Variable staff, basic, headers
```

**Linux/macOS (bash):**

The same command works in Git Bash on Windows. curl prompts for the staff password; the
`X-Requested-With` header is the required CSRF header.

```bash
curl -fsS --user staffdemo \
  -H 'Content-Type: application/json' \
  -H 'X-Requested-With: XMLHttpRequest' \
  --data '{"username":"praxis_demo","practiceName":"Praxis Dr. Huber"}' \
  http://localhost:8080/api/kvb/accounts
```

Use the staff username and password chosen in step 4; change `staffdemo` above if you chose
a different username. The response contains the practice `username` and generated `password`
for signing in to the app. Do not commit or share these credentials. Change `praxis_demo`
and `Praxis Dr. Huber` to create a different account. Reusing an existing username resets
its password.

### Windows script shortcut

```bat
scripts\create-practice-account.bat
scripts\create-practice-account.bat praxis_huber "Praxis Dr. Huber"
scripts\create-practice-account.bat praxis_huber "Praxis Dr. Huber" praxis
```

The script prompts for the staff password and uses `staffdemo` unless `STAFF_AUTH_USERNAME`
is set. Without a third argument it generates a practice password. The short demo password
in the third example requires the backend to have been started with
`--insthealthcom.demo.allow-short-passwords=true`. Only use it with synthetic data in a
local demo; command-line passwords can appear in shell history and process listings.

## 6. Run the practice app

### On an Android phone

1. Build the debug APK as described in step 3. Start the backend and create a practice
   account as described in steps 4 and 5.
2. On the phone, enable *Developer options* (tap *Build number* seven times) and **USB debugging**.
   Connect it via USB, unlock it and accept the USB debugging authorization prompt.
   Check the connection:

   ```bash
   adb devices
   ```

   The phone must be listed as `device`, not `unauthorized`. If the prompt does not appear,
   revoke USB debugging authorizations in the phone's developer options, reconnect it and
   accept the prompt. If several devices are connected, select one for the following commands
   with `ANDROID_SERIAL`: use `$env:ANDROID_SERIAL = '<serial>'` in PowerShell or
   `export ANDROID_SERIAL='<serial>'` in bash.
3. From the repository root, check whether the app is already installed:

   ```bash
   adb shell pm list packages de.kvb.kvb_status_app
   ```

   If the exact package `de.kvb.kvb_status_app` is listed, uninstall it before installing
   the APK. **This deletes the app's local data**, including the saved server address and login:

   ```bash
   adb uninstall de.kvb.kvb_status_app
   ```

   Install the APK:

   **Windows (PowerShell):**

   ```powershell
   adb install mobil\app\build\app\outputs\flutter-apk\app-debug.apk
   ```

   **Linux/macOS:**

   ```bash
   adb install mobil/app/build/app/outputs/flutter-apk/app-debug.apk
   ```

4. Choose how the app connects to the backend, then open the app and set **Server-Adresse**:

   - **USB-C:** Follow [Connect the app to the backend over USB-C](#connect-the-app-to-the-backend-over-usb-c).
   - **Wi-Fi:** Connect the phone and backend computer to the same network. Start the
     backend for network access (step 4) and enter the backend computer's network address
     in the app, e.g. `http://192.168.1.20:8080/`. Allow the connection through the firewall if needed.
     No `adb reverse` or USB connection is required after installation. Use only a trusted
     network: HTTP traffic and credentials are unencrypted.

5. Sign in with the practice account from step 5.

Only if you want to **install the app via LAN/Wi-Fi instead of USB**, connect ADB to the
phone's already configured ADB TCP endpoint with `adb connect <phone-ip>:5555` before
checking `adb devices`. This requires wireless ADB to have been set up on the phone first.
It is not needed when installing via USB, even if the app later connects to the backend
over Wi-Fi. The phone's IP for ADB is distinct from the backend computer's IP entered
as the server address in the app.

**Windows shortcut:** From the repository root, run `scripts\install-android-app.bat`
(or `scripts\install-android-app.bat <ip>:5555` for an already configured adb TCP endpoint).
It checks the device, uninstalls the existing app and its local data, installs the APK and
attempts `adb reverse`. Open the app and sign in as described above.

### Connect the app to the backend over USB-C

This works without the phone and computer being on the same Wi-Fi. The cable carries the
connection through ADB; it does not require the backend to be shared on the network.

1. Install **Plan B** and authorize USB debugging as described above. Keep the phone
   connected by USB-C and verify that `adb devices` lists it as `device`. If several devices
   are connected, select the phone with `ANDROID_SERIAL` as described above.
2. Start the backend on the computer and create a practice account (steps 4 and 5). For USB,
   the backend may listen only on `127.0.0.1`; there is no need for `--share` or
   `--server.address=0.0.0.0`. Leave it running and check that
   <http://localhost:8080/operator/> opens on the computer.
3. In a separate terminal on the computer, forward port 8080 on the phone to port 8080
   on the computer:

   ```bash
   adb reverse tcp:8080 tcp:8080
   adb reverse --list
   ```

   The list should include `tcp:8080 tcp:8080`. If the backend uses another port, replace
   the **second** `8080` with that port; keep the first one for the phone's address below.
4. Open **Plan B** on the phone, enter `http://localhost:8080/` as **Server-Adresse** and
   sign in with the practice account. Here `localhost` is the phone's forwarded port, not
   the computer's IP address.

Keep the USB connection active while using the app. If the phone is disconnected or ADB
restarts, check `adb devices` and `adb reverse --list` and repeat `adb reverse` if needed.
If the backend restarts, create the practice account again because demo data is in memory.

### On an Android emulator

1. Start the backend and create a practice account as described in steps 4 and 5.
   The backend can listen on `127.0.0.1`; `--share` is not needed. Keep it running.
2. Create an Android Virtual Device (AVD) using Android Studio's Device Manager or, if
   you do not already have an AVD, the Android SDK command-line tools below.

   For an **x86-64 computer**, install the emulator and an Android 36 system image, list
   the available device profiles, then create an AVD named `planb_pixel8pro` using the
   larger `pixel_8_pro` profile. The commands use the SDK configured in step 1; make sure
   `ANDROID_HOME` points to that SDK.

   **Windows (PowerShell):**

   ```powershell
   sdkmanager.bat --install "emulator" "platform-tools" "system-images;android-36;google_apis;x86_64"
   avdmanager.bat list device -c
   avdmanager.bat create avd -n planb_pixel8pro -k "system-images;android-36;google_apis;x86_64" -d pixel_8_pro
   ```

   **Linux/macOS:**

   ```bash
   "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --install "emulator" "platform-tools" "system-images;android-36;google_apis;x86_64"
   "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager" list device -c
   "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager" create avd -n planb_pixel8pro -k "system-images;android-36;google_apis;x86_64" -d pixel_8_pro
   ```

   Accept any SDK license prompts. To use another screen size, replace `pixel_8_pro` with
   a profile ID from the device list. On an ARM64 computer, such as an Apple Silicon Mac,
   replace `x86_64` with `arm64-v8a` in **both** commands. Run `sdkmanager.bat --list`
   on Windows or `"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --list` on
   Linux/macOS to find available images if needed. If `planb_pixel8pro` already exists,
   choose a different name rather than overwriting it.

   If `avdmanager` reports it could not load `devices.xml` but still lists device profiles
   or creates the AVD, check the result with `flutter emulators` before retrying.

   The commands use the SDK's `sdkmanager` and `avdmanager`, which Android now marks as
   deprecated in favor of its newer [Android CLI](https://developer.android.com/tools/agents/android-cli).
   They remain available in the SDK Command-Line Tools installed in step 1.

   List and start the AVD:

   ```bash
   flutter emulators
   flutter emulators --launch planb_pixel8pro
   ```

   Use the **emulator ID** from `flutter emulators` if you chose a different name. Wait
   for Android to finish booting and leave the emulator window open; its title may show
   `planb_pixel8pro:5554`. Then list running devices:

   ```bash
   flutter devices
   ```

   An entry such as `sdk gphone64 x86 64 (mobile) • emulator-5554` means the Android
   emulator's **device ID** is `emulator-5554`. The number can differ; Windows or Edge
   entries are not Android emulators. If several emulators are running,
   `adb -s emulator-5554 emu avd name` identifies which AVD uses that device ID.
3. From the repository root, run the app in debug mode. If the terminal is already in
   the app directory, skip the `cd` command:

   **Windows (PowerShell):**

   ```powershell
   cd mobil\app
   flutter run -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
   ```

   **Linux/macOS:**

   ```bash
   cd mobil/app
   flutter run -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
   ```

   Replace `emulator-5554` with the actual device ID. Flutter installs and starts the app
   on the selected emulator; each AVD has its own installed apps and data. In the app, check that
   **Server-Adresse** is `http://10.0.2.2:8080/` and sign in with the practice account.
   Keep the backend and emulator running. `10.0.2.2` is the Android emulator's address for the host computer's loopback interface;
   the emulator's own `localhost` is not the backend. No USB cable or `adb reverse` is needed.
   The debug build allows HTTP for this local demo. To stop the emulator, close its window.

#### Use the computer keyboard

If typing on the computer keyboard does not work in the emulator:

1. Close the emulator window.
2. Open the AVD configuration. For the example `planb_pixel8pro` on Windows:

   ```powershell
   notepad "$env:USERPROFILE\.android\avd\planb_pixel8pro.avd\config.ini"
   ```

   On Linux/macOS, edit `~/.android/avd/planb_pixel8pro.avd/config.ini` instead.
   Replace `planb_pixel8pro` with your AVD name if different.
3. Change `hw.keyboard=no` to `hw.keyboard=yes` and save the file. If the setting is
   missing, add `hw.keyboard=yes` on a new line.
4. Restart the emulator, click an input field and type using the computer keyboard.

### On an iOS simulator or in Chrome (development)

```bash
cd mobil/app
flutter devices
flutter run --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
```

Choose a device if Flutter asks. Server address: `http://localhost:8080/` for Chrome or the
iOS simulator, `http://10.0.2.2:8080/` for the Android emulator, or the network address
printed by `--share` for a real device. For a real iPhone use the Mac's `.local` host name as
described in the [practice app guide](mobil/app/README.md#3-install-on-a-real-iphone).
A previously saved server address takes precedence over the build-time default; change it in
the login screen if necessary. An empty address starts the separate offline demo
(`praxis` / `praxis`), not the backend account.

### Build the practice app for separate web hosting

```bash
./scripts/build-web-app.sh
```

The build is written to `mobil/app/build/web`; it is not copied into or served by the
backend, whose only browser app is the Angular operator dashboard at `/operator/`. A browser
build must be hosted separately and configured to reach the backend API.

### Check the connection and stop

In the dashboard open **Message Campaigns → New survey**, choose **Practices → Add all app
practices** and send it. The app polls about every five seconds; answer the survey and check
the response in the dashboard. Demo simulations are labelled and are not real practice responses.

Stop Flutter with `q` in its terminal and the backend with `Ctrl+C`. After a restart, create
the practice account again.

## 7. Run the tests

Backend and contract tests (need a running Docker-compatible container runtime, even though
the local H2 demo does not):

```bash
(cd services/planb_backend && ./mvnw verify)                       # Windows: mvnw.cmd verify
(cd services/operator-client && npm ci && npm run test:contracts)
```

`verify` runs the Spring HTTP tests and PostgreSQL/Flyway integration tests using isolated
Testcontainers, including a packaged production-profile restart. The contract test starts the
JAR produced by `verify` against an isolated in-memory demo database.

Operator dashboard:

```bash
cd services/operator-frontend
npm ci
npm test
npx playwright install chromium
npx playwright test
npm run test:oidc
npm run build
```

The default Playwright run packages and starts its own H2-backed demo server. Map tiles need
network access; the incident and practice lists remain usable without them. `npm run test:oidc`
starts an isolated local Keycloak realm and Spring backend, then checks OIDC login, an API read,
CSRF rejection/acceptance and OIDC logout; it requires Docker and stops its Keycloak container.

Practice app:

```bash
cd mobil/app
flutter analyze
flutter test
```

## Script overview

| Windows | Linux/macOS | Purpose |
|---|---|---|
| `scripts\building-all.bat` | commands in step 3 | build backend, dashboard and Android APK |
| `scripts\run-backend.bat` | `scripts/run-dashboard.sh` | start backend + dashboard |
| `scripts\run-dashboard.cmd` | `scripts/run-dashboard.sh` | start backend via `mvnw spring-boot:run` (no prior build) |
| `scripts\create-practice-account.bat` | curl command in step 5 | create a practice login |
| `scripts\install-android-app.bat` | adb commands in step 6 | replace the app on a connected phone |
| – | `scripts/run-app.sh` | run the app on the running iOS simulator |
| – | `scripts/build-web-app.sh` | build the practice app for separate web hosting |

## Troubleshooting

| Problem | Solution |
|---|---|
| `java`, `flutter` or `adb` not found | finish the installation, check `PATH`/`JAVA_HOME`/`ANDROID_HOME`, open a new terminal |
| Android app cannot reach a plain-HTTP backend | Android release builds require HTTPS; use the debug build for the local demo |
| Wrong Java version is used | point `JAVA_HOME` to the JDK 25+ installation |
| Android build uses the wrong JDK | run `flutter doctor -v` to see which Java Flutter uses; select JDK 25 or 26 with `flutter config --jdk-dir=<path-to-jdk>` |
| `npm ci` fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` | replace `cafile` in your user `.npmrc` with `NODE_EXTRA_CA_CERTS`, see [Behind a company proxy](#behind-a-company-proxy) |
| `generate:api` fails with `openapi-generator-cli` not found (Windows: `Der Befehl "openapi-generator-cli" ist entweder falsch geschrieben oder konnte nicht gefunden werden`) | npm is older than 11.20.0 (e.g. Node 24.18.0 ships npm 11.16.0); switch to Node 26.13.1 (with nvm: `nvm install 26.13.1` and `nvm use 26.13.1`) or update npm, see [Install the prerequisites](#1-install-the-prerequisites) and [why npm 11.20.0 is required](#why-npm-11200-is-required), then build again |
| Dashboard build fails with missing API types (e.g. `Disruption`) | run `npm run generate:api` in `services/operator-frontend` before building it by hand |
| Port 8080 in use | stop the other server, or `set PORT=8081` before `run-backend.bat`; on Linux/macOS `cd services/planb_backend && ./mvnw spring-boot:run -Dspring-boot.run.arguments=--server.port=8081` |
| `401` in the dashboard or account request | wrong staff username/password; restart the backend with the intended credentials. The practice app needs the separate practice account from step 5 |
| `403` on staff write requests | the `X-Requested-With: XMLHttpRequest` header is missing |
| App cannot log in | create the practice account again after each backend restart; check the server address |
| Phone cannot connect | same trusted network, backend started with `--share`, firewall allows Java/Docker, or use USB + `adb reverse` |
| Dashboard opens on the computer under its Wi-Fi address, but not on the phone in the same Wi-Fi | the Wi-Fi isolates devices from each other (common in venue/guest networks); use the computer's mobile hotspot (`http://192.168.137.1:8080/` on Windows) or USB + `adb reverse`, see the [Windows cheatsheet](CHEATSHEET-windows.md) |
| Device not listed by `adb devices` | enable USB debugging, accept the prompt on the phone, try another cable/USB mode (file transfer) |
| Map is empty | the map tiles need internet access; lists still work |

### Why npm 11.20.0 is required

`services/operator-frontend/package.json` blocks the install script of
`@openapitools/openapi-generator-cli` on purpose (`"allowScripts": { "@openapitools/openapi-generator-cli": false }`);
that script only shows a donation message. Older npm versions (e.g. 11.16) then also skip creating the
`openapi-generator-cli` command in `node_modules/.bin`, so `npm run generate:api` fails. npm 11.20.0
installs the command and still skips the script. Update npm instead of changing `allowScripts`: do not
set the entry to `true` and do not run `npm approve-scripts` for this package.

## Repository structure

```text
mobil/app/                    Flutter practice app
services/planb_backend/       Spring Boot API + KVB dashboard (default backend)
services/operator-frontend/   Angular operator dashboard and integration tests
services/operator-client/     contract merge and validation tooling
contracts/                    Shared API contracts (OpenAPI + decisions)
docs/                         Challenge docs, handover spec, crisis-map concept, deployment guide
scripts/                      Local start, build, Flutter web build and data helpers
testdata/synthetic/           Synthetic-only demo and test data
infra/local/                  Local development infrastructure (e.g. Keycloak for OIDC)
presentation/                 Final slides and demo materials
archive/status-backend/       Historical Quarkus service, kept for comparison only
```

The packaged backend runs with `java -jar services/planb_backend/target/planb-backend.jar`
(build it as in step 3, configure staff credentials as in step 4). The
[Azure deployment guide](docs/azure-container-apps-deployment.md) describes the PostgreSQL
production profile. The documentation under [`archive/status-backend/`](archive/status-backend/)
is historical.

## API contracts

The app and operator dashboard have separate machine-readable contracts:
[`contracts/practice-openapi.yaml`](contracts/practice-openapi.yaml) and
[`contracts/operator-openapi.yaml`](contracts/operator-openapi.yaml).
The Spring Boot build merges both contracts and uses OpenAPI Generator 7.28.0's `spring`
server generator for the interfaces implemented by the Spring MVC service. The Angular
dashboard calls the operator API; `services/operator-client` provides contract merging and
validation. The Flutter practice client is generated from the practice contract using the
same generator version. Domain decisions are in [`contracts/mobile-api.md`](contracts/mobile-api.md).

| Who | Endpoints |
|---|---|
| Practice app | `POST /auth/login`, `GET /api/practice/messages`, `POST /api/practice/messages/{id}/answers`, `/api/practice/disruptions` |
| KVB dashboard | `GET /api/status`, `POST/GET /api/kvb/messages`, `GET /api/kvb/messages/{id}/answers`, `POST /api/kvb/accounts` |

The `/operator/` dashboard uses OIDC bearer tokens when enabled and falls back to Basic auth
when OIDC is disabled; the practice app uses a separate device Bearer token. Use HTTPS and a
trusted proxy configuration outside local demos.

## Making changes

- Work on a branch and open a pull request against `main`.
- When changing an endpoint, change the relevant contract in [`contracts/`](contracts) first
  (see [API contracts](#api-contracts)).
- Run the tests of the parts you changed (step 7) before opening the pull request.
- Never commit real personal data, credentials, tokens or `.env` files.
