"""Run: python testserver.py  - the app plus a fake vehicle flying circles. No hardware needed."""
import functools, math, threading, time, webbrowser
from http.server import ThreadingHTTPServer
from pymavlink import mavutil
import vehicle
from server import Handler, web_root

LAT, LON = -1.286, 36.817  # Nairobi

def fake_vehicle():
    out = mavutil.mavlink_connection("udpout:127.0.0.1:14550")
    t = 0
    while True:
        a = t * 0.1  # angle round a 150 m circle, flown at 15 m/s
        heading = (math.degrees(a) + 90) % 360
        out.mav.global_position_int_send(
            t * 1000, int((LAT + 150 * math.cos(a) / 111320) * 1e7), int((LON + 150 * math.sin(a) / 111320) * 1e7),
            0, int((60 + 15 * math.sin(a / 3)) * 1000),
            int(1500 * math.cos(math.radians(heading))), int(1500 * math.sin(math.radians(heading))), 0, int(heading * 100))
        out.mav.sys_status_send(0, 0, 0, 0, int(max(9.9, 12.6 - t * 0.01) * 1000), 450, -1, 0, 0, 0, 0, 0, 0)
        out.mav.attitude_send(t * 1000, math.radians(9), math.radians(4 * math.sin(a)), 0, 0, 0, 0)
        t += 1
        time.sleep(1)

if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", 8000), functools.partial(Handler, directory=web_root()))
    vehicle.connect("mavlink", "udpin:127.0.0.1:14550", 57600)
    threading.Thread(target=fake_vehicle, daemon=True).start()
    print("Open http://localhost:8000/overview.html  (Ctrl+C to stop)")
    webbrowser.open("http://localhost:8000/overview.html")
    srv.serve_forever()
