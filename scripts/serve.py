"""Local development server for the generator and editor.

Like `python3 -m http.server`, but tells the browser to check for changed files on every
request (Cache-Control: no-cache), so edits to the code or templates show up on a normal reload
instead of a stale copy being reused. Unchanged files still come from the browser's cache.

Usage: python3 scripts/serve.py [port]    (default port 5507)
"""

import functools
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5507
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer(('localhost', port), handler) as server:
        print(f'Serving {ROOT} at http://localhost:{port}/')
        server.serve_forever()


if __name__ == '__main__':
    main()
