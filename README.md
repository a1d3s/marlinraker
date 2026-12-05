![](https://img.shields.io/github/v/tag/a1d3s/marlinraker?label=release)
![](https://img.shields.io/github/last-commit/a1d3s/marlinraker)
![](https://img.shields.io/github/license/a1d3s/marlinraker)
![](https://img.shields.io/github/issues-raw/a1d3s/marlinraker)
![](https://img.shields.io/tokei/lines/github/a1d3s/marlinraker)
![](https://img.shields.io/github/downloads/a1d3s/marlinraker/total)

## Overview
Marlinraker is a tool that connects an external device to your Marlin 3D Printer
via serial and emulates Moonraker API endpoints. This enables you to use
your favorite Klipper interfaces like Mainsail and Fluidd with Marlin
machines. The Node.js runtime makes it performant enough to easily run
on low-power SBCs like the Raspberry Pi Zero W and even on Windows machines.

## Installation von Raspberry Pi OS Lite (32-Bit), marlinraker, nginx und Fluidd

Diese Anleitung beschreibt den kompletten Aufbau eines Marlin-Drucker-Setups auf Basis von **Raspberry Pi OS Lite (32-Bit)** mit **Node.js 20**, **marlinraker**, **`ustreamer`** (als stabiler Kamera-Backend-Dienst ohne `crowsnest`), **nginx** (als Reverse-Proxy für WebSocket, API und Kamera) sowie **Fluidd**.

### 1. Raspberry Pi OS Lite (32-Bit) installieren

1. Lade das Image **Raspberry Pi OS Lite (32-bit)** herunter und schreibe es mit dem **Raspberry Pi Imager** auf die SD-Karte.
2. Aktiviere im Imager vor dem Schreiben **SSH** (sowie bei Bedarf WLAN und Benutzer/Passwort).
3. Stecke die SD-Karte in den Raspberry Pi, starte ihn und verbinde dich per SSH:

```bash
ssh <benutzer>@<ip-adresse>
```

### 2. System aktualisieren und Basis-Pakete (inkl. `ustreamer`) installieren

Aktualisiere die Paketquellen und installierte Pakete und installiere die benötigten Werkzeuge wie `git`, `curl`, `ca-certificates`, `gnupg`, `unzip`, `nginx`, `build-essential` sowie **`ustreamer`** (anstelle von `crowsnest` für den direkten MJPEG-/Snapshot-Stream auf Port `8080`):

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y git curl ca-certificates gnupg unzip nginx ustreamer build-essential
```

Prüfe anschließend die installierten Versionen:

```bash
nginx -v
ustreamer --version
```

### 3. Node.js 20 installieren

Installiere **Node.js 20** (inklusive `npm`), bevor du `marlinraker` klonst und baust:

```bash
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | sudo gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" | sudo tee /etc/apt/sources.list.d/nodesource.list >/dev/null
sudo apt update
sudo apt install -y nodejs
```

Prüfe danach, ob Node.js 20 und `npm` sauber zur Verfügung stehen:

```bash
node -v
npm -v
```

### 4. `marlinraker` installieren und einrichten

Klone `marlinraker` in ein Arbeitsverzeichnis, installiere die Abhängigkeiten und baue das Projekt:

```bash
mkdir -p ~/marlin
cd ~/marlin
git clone https://github.com/a1d3s/marlinraker.git
cd marlinraker
npm install
npm run build
```

#### Konfiguration anpassen

Lege deine Konfiguration an bzw. prüfe `config/marlinraker.toml`:

```bash
cp config/marlinraker.example.toml config/marlinraker.toml 2>/dev/null || true
nano config/marlinraker.toml
```

Achte insbesondere auf die Werte unter `[web]` und `[serial]` (Beispielwerte):

```toml
#<include printer.toml>

[web]
port = 7127
cors_domains = []

[serial]
port = "/dev/ttyUSB1"
baud_rate = "250000"
max_connection_attempts = 5
connection_timeout = 5000
```

#### `systemd`-Dienst für `marlinraker` anlegen

Erstelle eine Service-Unit unter `/etc/systemd/system/marlinraker.service` (passe `User` und `WorkingDirectory` bei Bedarf an deinen Benutzer und Pfad an):

```bash
sudo tee /etc/systemd/system/marlinraker.service >/dev/null <<'EOF'
[Unit]
Description=MarlinRaker Moonraker-compatible API for Marlin
After=network.target

[Service]
Type=simple
User=<benutzer>
WorkingDirectory=/home/<benutzer>/marlin/marlinraker
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now marlinraker
systemctl status marlinraker --no-pager -l
```

### 5. `ustreamer` als `systemd`-Service einrichten

Damit die Kamera dauerhaft im Hintergrund läuft und über `127.0.0.1:8080` für `nginx` bzw. Fluidd bereitsteht, lege eine Service-Unit für `/usr/bin/ustreamer` an (passe `/dev/video0`, Auflösung und Framerate bei Bedarf an deine Kamera an):

```bash
sudo tee /etc/systemd/system/ustreamer.service >/dev/null <<'EOF'
[Unit]
Description=uStreamer MJPEG Camera Streamer
After=network.target

[Service]
Type=simple
User=<benutzer>
ExecStart=/usr/bin/ustreamer --device=/dev/video0 --host=127.0.0.1 --port=8080 --resolution=1280x720 --desired-fps=30
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now ustreamer
systemctl status ustreamer --no-pager -l
```

### 6. Fluidd installieren

Lade das aktuelle Release von Fluidd herunter und entpacke es in das in `nginx` hinterlegte Verzeichnis (`/home/<benutzer>/fluidd`):

```bash
mkdir -p /home/<benutzer>/fluidd
cd /home/<benutzer>/fluidd
curl -L "https://github.com/fluidd-core/fluidd/releases/latest/download/fluidd.zip" -o fluidd.zip
unzip -o fluidd.zip && rm fluidd.zip
```

Stelle sicher, dass `nginx` Lesezugriff auf `/home/<benutzer>/fluidd` hat (z. B. über passende Verzeichnisrechte `chmod +x` auf den übergeordneten Ordnern):

```bash
chmod 755 /home/<benutzer> /home/<benutzer>/fluidd
```
### 7. `nginx` installieren und konfigurieren

Falls `nginx` noch nicht installiert ist:

```bash
sudo apt update
sudo apt install -y nginx
```

Lege die Site-Konfiguration `/etc/nginx/sites-available/fluidd` an, um Fluidd auszuliefern und Anfragen an `/websocket`, die API-Endpunkte sowie `/webcam/` (auf `ustreamer` unter Port `8080`) weiterzuleiten:

```bash
sudo tee /etc/nginx/sites-available/fluidd >/dev/null <<'EOF'
server {
    listen 80 default_server;
    listen [::]:80 default_server;

    access_log /var/log/nginx/fluidd-access.log;
    error_log /var/log/nginx/fluidd-error.log;

    client_max_body_size 100M;

    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 4;
    gzip_buffers 16 8k;
    gzip_http_version 1.1;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    location / {
        root /home/<benutzer>/fluidd;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    location = /index.html {
        add_header Cache-Control "no-store, no-cache, must-revalidate";
    }

    location /websocket {
        proxy_pass http://127.0.0.1:7127/websocket;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 86400;
    }

    location ~ ^/(printer|api|access|machine|server)/ {
        proxy_pass http://127.0.0.1:7127$request_uri;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /webcam/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
EOF
```

Aktiviere die Konfiguration, deaktiviere die Standard-Site und lade `nginx` neu:

```bash
sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/fluidd /etc/nginx/sites-enabled/fluidd
sudo nginx -t && sudo systemctl reload nginx
```


Rufe anschließend `http://<ip-adresse>/` im Browser auf und prüfe, ob Fluidd lädt, sich mit `marlinraker` verbindet und die Kamera unter `/webcam/?action=stream` bzw. `/webcam/?action=snapshot` erreichbar ist.

For more information, check out the [official documentation](https://marlinraker.readthedocs.io/) [a1d3s blog](https://www.piprojects.net/3d-druck/marlinraker-und-fluidd).
