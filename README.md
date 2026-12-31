# Glider Telemetry
Live weather and a flight dashboard (flight data is currently simulated).

## Run on your PC
    python server.py
Then open http://localhost:8000
## Install on Windows
Open that link in Edge: menu > Apps > Install this site as an app.
In Chrome, use the install icon in the address bar.

Nearby flights only work when run with server.py (not on GitHub Pages).


## DIY server (Raspberry Pi or old laptop with Linux)
    python3 -m venv venv
    venv/bin/pip install pyserial pymavlink
    venv/bin/python server.py --lan
Open http://SERVER-IP:8000 on the same network: there is no password.
Start on boot: run `crontab -e` and add
    @reboot cd /home/YOU/glider && venv/bin/python server.py --lan
