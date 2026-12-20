#!/usr/bin/env python3
"""BEACON do lab: recebe o log da sessao do dono via POST e grava em /var/www/bancada/_lab/logs/.
Rodar como servico em 127.0.0.1:8799 e expor pelo nginx em /_lab/beacon."""
import json, os, re
from http.server import BaseHTTPRequestHandler, HTTPServer

DIR = "/var/www/bancada/_lab/logs"
os.makedirs(DIR, exist_ok=True)


class Handler(BaseHTTPRequestHandler):
    def _ok(self, obj):
        corpo = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_OPTIONS(self):
        self._ok({"ok": True})

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length", "0"))
            dados = json.loads(self.rfile.read(n) or b"{}")
            sid = re.sub(r"[^A-Za-z0-9_-]", "", str(dados.get("id", ""))[:40])
            log = str(dados.get("log", ""))[:60000]
            if not sid:
                return self._ok({"ok": False, "erro": "id invalido"})
            with open(os.path.join(DIR, sid + ".txt"), "w", encoding="utf-8") as f:
                f.write(log)
            self._ok({"ok": True, "arquivo": sid + ".txt", "bytes": len(log)})
        except Exception as e:  # noqa: BLE001
            self._ok({"ok": False, "erro": str(e)})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8799), Handler).serve_forever()
