import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .app import App


def serve(folder, port=8080):
    app = App(folder)

    class Handler(BaseHTTPRequestHandler):
        def answer(self):
            response = app.handle(self.command, self.path)
            self.send_response(response.status)
            for name, value in response.headers.items():
                self.send_header(name, value)
            self.end_headers()
            self.wfile.write(response.body)

        do_GET = do_HEAD = answer

    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()


if __name__ == "__main__":
    serve(sys.argv[1])
