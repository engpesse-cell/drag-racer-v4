#!/usr/bin/env python3
"""Servidor estatico com threads e MIME correto (o http.server padrao atende uma
requisicao por vez, e a pagina pede varios assets ao mesmo tempo)."""
import functools
import http.server
import socketserver
import sys

PORTA = int(sys.argv[1]) if len(sys.argv) > 1 else 8932
RAIZ = sys.argv[2] if len(sys.argv) > 2 else "/var/www/bancada"


class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


class Servidor(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    Handler = functools.partial(H, directory=RAIZ)
    with Servidor(("127.0.0.1", PORTA), Handler) as srv:
        print("servindo %s em http://127.0.0.1:%d" % (RAIZ, PORTA), flush=True)
        srv.serve_forever()
