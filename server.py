"""Run: python server.py  then open http://localhost:8000"""
import json, math, time, functools, urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from pathlib import Path
import sys
import vehicle

NM = 27  # search radius, about 50 km
cache = {}

def km(a, b, c, d):
    p, q = math.radians(a), math.radians(c)
    h = math.sin((q - p) / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin(math.radians(d - b) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

def fetch(item):
    name, url = item
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "glider-telemetry (personal project)"})
        with urllib.request.urlopen(req, timeout=8) as r:
            d = json.load(r)
        out = []
        if name == "OpenSky":
            for s in d.get("states") or []:
                if s[8] or s[5] is None or s[6] is None or (s[3] and time.time() - s[3] > 60):
                    continue
                out.append(dict(id=s[0], call=(s[1] or "").strip(), lat=s[6], lon=s[5],
                                alt=None if s[7] is None else round(s[7])))
        else:
            for a in d.get("ac") or d.get("aircraft") or []:
                ft = a.get("alt_baro")
                if "lat" not in a or "lon" not in a or ft == "ground" or a.get("seen_pos", 0) > 60:
                    continue
                out.append(dict(id=a.get("hex"), call=(a.get("flight") or "").strip(), lat=a["lat"], lon=a["lon"],
                                alt=round(ft * 0.3048) if isinstance(ft, (int, float)) else None))
        return name, out
    except Exception:
        return name, None

def flights(lat, lon):
    key = (lat, lon)
    if key in cache and time.time() - cache[key][0] < 15:
        return cache[key][1]
    dy = NM * 1.852 / 111
    dx = dy / max(0.2, math.cos(math.radians(lat)))
    urls = {
        "adsb.lol": f"https://api.adsb.lol/v2/lat/{lat}/lon/{lon}/dist/{NM}",
        "adsb.fi": f"https://opendata.adsb.fi/api/v3/lat/{lat}/lon/{lon}/dist/{NM}",
        "airplanes.live": f"https://api.airplanes.live/v2/point/{lat}/{lon}/{NM}",
        "OpenSky": f"https://opensky-network.org/api/states/all?lamin={lat-dy}&lamax={lat+dy}&lomin={lon-dx}&lomax={lon+dx}",
    }
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(fetch, urls.items()))
    planes = {}
    for _, found in results:
        for p in found or []:
            p["km"] = round(km(lat, lon, p["lat"], p["lon"]), 1)
            planes.setdefault(p["id"], p)
    data = dict(planes=sorted(planes.values(), key=lambda p: p["km"]),
                ok=[n for n, f in results if f is not None],
                failed=[n for n, f in results if f is None])
    cache[key] = (time.time(), data)
    return data

def web_root():
    """A 'web' folder next to the .exe wins over the bundled files, so updates need no rebuild."""
    if getattr(sys, "frozen", False):
        outside = Path(sys.executable).parent / "web"
        if (outside / "index.html").exists():
            return str(outside)
    return str(Path(__file__).parent)

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def reply(self, data):
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        u = urlparse(self.path)
        if u.path != "/connect" or self.headers.get("X-Glider") != "1":
            return self.send_error(403)
        q = parse_qs(u.query)
        try:
            kind, baud = q["kind"][0], int(q["baud"][0])
            port = q.get("port", [""])[0]
            # only serial ports and incoming UDP, never files
            if kind != "off" and not (port.startswith("udpin:") or port in vehicle.ports()):
                return self.reply({"error": "unknown port"})
            vehicle.connect(kind, port, baud)
        except (KeyError, ValueError, ImportError):
            return self.send_error(400)
        self.reply({"ok": True})

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/telemetry":
            return self.reply(vehicle.snapshot())
        if u.path == "/ports":
            return self.reply(vehicle.ports())
        if u.path != "/flights":
            return super().do_GET()
        try:
            q = parse_qs(u.query)
            lat, lon = round(float(q["lat"][0]), 3), round(float(q["lon"][0]), 3)
            body = json.dumps(flights(lat, lon)).encode()
        except (KeyError, ValueError):
            return self.send_error(400)
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

if __name__ == "__main__":
    lan = "--lan" in sys.argv  # lets other devices on your home network open the app
    print("Open http://localhost:8000")
    ThreadingHTTPServer(("0.0.0.0" if lan else "127.0.0.1", 8000),
                        functools.partial(Handler, directory=web_root())).serve_forever()
