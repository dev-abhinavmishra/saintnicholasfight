"""Starts a small web server for The Longest Night, on this computer only: python3 serve.py

Python's own "python3 -m http.server" lets only five connections wait at once. The game asks for
hundreds of files in the same moment, so some of them can get lost and the game doesn't start.
This one lets 256 wait. Give a port as the first argument to use another one: python3 serve.py 8080
"""
import functools
import http.server
import os
import sys


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript",
                      ".json": "application/json", ".wasm": "application/wasm", ".woff2": "font/woff2"}

    def log_message(self, *args):
        pass


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
here = os.path.dirname(os.path.abspath(__file__))
with Server(("127.0.0.1", port), functools.partial(Files, directory=here)) as server:
    print("Open this in your browser. Stop with Ctrl+C.\n\n  The Longest Night  http://localhost:%d/\n" % port)
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
