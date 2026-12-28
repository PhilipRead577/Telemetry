"""Receive-only link to a flight controller (MAVLink) or GPS module (NMEA). Never sends commands to the vehicle."""
import math, threading, time

state = {"status": "Not connected"}
current = 0  # changing this stops the old reader thread

def ports():
    try:
        from serial.tools import list_ports
        return [p.device for p in list_ports.comports()]
    except Exception:  # e.g. Android, which has no port listing
        return []

def connect(kind, port, baud):
    global current
    current += 1
    state.clear()
    state["status"] = "Connecting..."
    if kind != "off":
        threading.Thread(target=run, args=(current, kind, port, baud), daemon=True).start()
    else:
        state["status"] = "Not connected"

def put(me, **values):
    if me == current:
        state.update(values, at=time.time(), status="Connected")

def run(me, kind, port, baud):
    link = None
    try:
        if kind == "nmea":
            import serial
            link = serial.Serial(port, baud, timeout=1)
            while me == current:
                nmea(me, link.readline().decode("ascii", "ignore").strip())
        else:
            from pymavlink import mavutil
            link = mavutil.mavlink_connection(port, baud=baud)
            asked = False
            while me == current:
                m = link.recv_match(blocking=True, timeout=1)
                if not m:
                    continue
                t = m.get_type()
                if t == "HEARTBEAT" and m.autopilot != 8 and not asked:  # 8 = not an autopilot
                    # ask ArduPilot to send telemetry at 2 Hz
                    link.mav.request_data_stream_send(m.get_srcSystem(), m.get_srcComponent(), 0, 2, 1)
                    asked = True
                elif t == "GLOBAL_POSITION_INT" and (m.lat or m.lon):
                    put(me, lat=m.lat / 1e7, lon=m.lon / 1e7, alt=m.relative_alt / 1000,
                        speed=math.hypot(m.vx, m.vy) * 0.036, heading=None if m.hdg == 65535 else m.hdg / 100)
                elif t == "SYS_STATUS":
                    put(me, volts=None if m.voltage_battery == 65535 else m.voltage_battery / 1000,
                        amps=None if m.current_battery < 0 else m.current_battery / 100)
                elif t == "ATTITUDE":
                    put(me, roll=math.degrees(m.roll), pitch=math.degrees(m.pitch), yaw=math.degrees(m.yaw) % 360)
                elif t == "VFR_HUD":
                    put(me, air=m.airspeed, climb=m.climb)
                elif t == "GPS_RAW_INT" and m.fix_type >= 3:
                    state.setdefault("ground", m.alt / 1000)
                    put(me, gpsalt=m.alt / 1000 - state["ground"])
                elif t == "AOA_SSA":
                    put(me, aoa=m.AOA)
                elif t == "RADIO_STATUS":
                    put(me, rssi=m.rssi, loss=round(link.packet_loss(), 1))
                elif t == "SERVO_OUTPUT_RAW":
                    put(me, servo=[m.servo1_raw, m.servo2_raw, m.servo3_raw, m.servo4_raw])
                elif t == "ESC_TELEMETRY_1_TO_4":
                    put(me, temp=m.temperature[0], rpm=m.rpm[0])
                elif t == "STATUSTEXT":
                    put(me, text=m.text)
    except Exception as e:
        if me == current:
            state.clear()
            state["status"] = f"Failed: {e}"
    finally:
        if link:
            link.close()

def degrees(value, side):
    v = float(value)
    d = int(v // 100) + (v % 100) / 60
    return -d if side in ("S", "W") else d

def nmea(me, line):
    if not line.startswith("$") or "*" not in line:
        return
    body, check = line[1:].split("*", 1)
    x = 0
    for c in body:
        x ^= ord(c)
    f = body.split(",")
    try:
        if x != int(check[:2], 16):
            return
        if f[0].endswith("GGA") and f[6] not in ("", "0"):
            msl = float(f[9])
            state.setdefault("ground", msl)
            put(me, lat=degrees(f[2], f[3]), lon=degrees(f[4], f[5]), alt=msl - state["ground"])
        elif f[0].endswith("RMC") and f[2] == "A":
            put(me, speed=float(f[7] or 0) * 1.852, heading=float(f[8]) if f[8] else None)
    except (ValueError, IndexError):
        pass

def snapshot():
    s = dict(state)
    s["age"] = time.time() - s.pop("at") if "at" in s else None
    return s
