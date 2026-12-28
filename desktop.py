import functools, threading
from http.server import ThreadingHTTPServer
import webview
from server import Handler, web_root

class Quiet(Handler):
    def log_message(self, *args):  # a windowed .exe has no console to log to
        pass

root = web_root()
srv = ThreadingHTTPServer(("127.0.0.1", 8765), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
webview.settings["ALLOW_DOWNLOADS"] = True
webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = False
for title, page, w, h in [("Mission dashboard", "mission", 1280, 800),
                          ("Weather and flights", "weather", 700, 800),
                          ("Simulator", "simulator", 500, 800)]:
    webview.create_window(title, f"http://127.0.0.1:8765/{page}.html", width=w, height=h)
webview.start(private_mode=False)  # keeps saved sessions
