#!/usr/bin/env python3
"""recebe_log.py — recebe o log automático de cada acesso ao DRAG RACER V4.

Escuta em 127.0.0.1:8791 (nginx faz o proxy de /_log para cá) e grava uma linha JSON
por batida em /root/arrancada/logs/acessos-YYYY-MM-DD.jsonl.

Por que existe: no MacBook do dono a interface trava depois da segunda tela e ele não
consegue nem clicar no botão de log. Aqui o log vai sozinho, por beacon, de dentro de um
Web Worker — então o registro continua mesmo quando a thread principal trava.
"""
import json
import os
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DIR = "/root/arrancada/logs"
os.makedirs(DIR, exist_ok=True)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
            bruto = self.rfile.read(min(n, 200_000)) if n else b"{}"
            dados = json.loads(bruto.decode("utf-8", "replace") or "{}")
        except Exception as e:
            dados = {"erro_parse": str(e)}

        dados["_servidor_quando"] = datetime.now(timezone.utc).isoformat()
        dados["_ip"] = self.headers.get("CF-Connecting-IP") or self.client_address[0]
        dados["_ua"] = (self.headers.get("User-Agent") or "")[:200]
        ref = self.headers.get("Referer")
        if ref:
            dados["_referer"] = ref[:200]

        dia = time.strftime("%Y-%m-%d")
        caminho = os.path.join(DIR, f"acessos-{dia}.jsonl")
        try:
            with open(caminho, "a", encoding="utf-8") as f:
                f.write(json.dumps(dados, ensure_ascii=False) + "\n")
        except Exception:
            pass

        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        # painel rápido: últimas linhas gravadas
        dia = time.strftime("%Y-%m-%d")
        caminho = os.path.join(DIR, f"acessos-{dia}.jsonl")
        linhas = []
        try:
            with open(caminho, "rb") as f:
                linhas = f.read().decode("utf-8", "replace").strip().split("\n")[-80:]
        except FileNotFoundError:
            pass
        corpo = ("\n".join(linhas) or "sem registros hoje").encode()
        self.send_response(200)
        self._cors()
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", 8791), Handler)
    print("recebe_log em 127.0.0.1:8791", flush=True)
    srv.serve_forever()
