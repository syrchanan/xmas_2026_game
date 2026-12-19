"""Local dev server that disables browser caching, so edits show up on a normal reload.

Usage (from the repo root):  python3 tools/serve.py [port]
"""

import http.server
import sys
from functools import partial
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    handler = partial(NoCacheHandler, directory=str(ROOT))
    print(f"Serving {ROOT} at http://localhost:{port}/ (no caching)")
    http.server.ThreadingHTTPServer(("", port), handler).serve_forever()
