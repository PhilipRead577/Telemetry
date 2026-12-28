# Glider Telemetry
Live weather and a flight dashboard (flight data is currently simulated).

## Run on your PC
    python server.py
Then open http://localhost:8000

## Deploy (GitHub Pages)
1. Create a public repository on github.com, e.g. glider-telemetry.
2. Add file > Upload files. Drag in all the files from this folder (not the folder itself). Commit.
3. Settings > Pages > Deploy from a branch > main, / (root) > Save.
4. After a few minutes open https://YOURNAME.github.io/glider-telemetry/

## Install on Windows
Open that link in Edge: menu > Apps > Install this site as an app.
In Chrome, use the install icon in the address bar.

Nearby flights only work when run with server.py (not on GitHub Pages).

## Updates (Windows app)
Copy new .html .js .css .json .png files into dist\web and reopen the app. Rebuild with build.bat only when a .py file changes.

## DIY server (Raspberry Pi or old laptop with Linux)
    python3 -m venv venv
    venv/bin/pip install pyserial pymavlink
    venv/bin/python server.py --lan
Open http://SERVER-IP:8000 on the same network. Do not forward this port to the internet: there is no password.
Start on boot: run `crontab -e` and add
    @reboot cd /home/YOU/glider && venv/bin/python server.py --lan
