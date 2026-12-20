#!/usr/bin/env python3
"""prova_ponte.py — prova de que o ChatGPT conectado consegue ler o pedido do Hermes.

Handshake MCP completo (initialize -> notifications/initialized -> tools/list -> tools/call).
Só conta como pronto se `perguntas_pendentes` devolver o texto do arquivo.
"""
import json
import urllib.request

BASE = "http://127.0.0.1:8000/mcp"


def post(payload, sid=None):
    dados = json.dumps(payload).encode()
    req = urllib.request.Request(BASE, data=dados, method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json, text/event-stream")
    if sid:
        req.add_header("Mcp-Session-Id", sid)
    resp = urllib.request.urlopen(req, timeout=25)
    corpo = resp.read().decode("utf-8", "replace")
    return resp.headers.get("Mcp-Session-Id"), corpo


# 1) initialize
sid, corpo = post({"jsonrpc": "2.0", "id": 1, "method": "initialize",
                   "params": {"protocolVersion": "2025-06-18", "capabilities": {},
                              "clientInfo": {"name": "prova-ponte", "version": "1"}}})
print("initialize:", "ok" if sid else "SEM SESSION ID", "|", corpo[:120].replace("\n", " "))

# 2) initialized (notificação)
try:
    post({"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
except Exception as e:
    print("initialized: aviso", e)

# 3) tools/list
_, corpo = post({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}, sid)
nomes = []
try:
    d = json.loads(corpo.split("data: ", 1)[-1] if "data: " in corpo else corpo)
    nomes = [t["name"] for t in d["result"]["tools"]]
except Exception:
    pass
print("tools:", len(nomes), nomes)

# 4) tools/call perguntas_pendentes
_, corpo = post({"jsonrpc": "2.0", "id": 3, "method": "tools/call",
                 "params": {"name": "perguntas_pendentes", "arguments": {}}}, sid)
txt = corpo
try:
    d = json.loads(corpo.split("data: ", 1)[-1] if "data: " in corpo else corpo)
    txt = d["result"]["content"][0]["text"]
except Exception as e:
    print("parse tools/call falhou:", e)

print("\n--- perguntas_pendentes devolveu %d chars ---" % len(txt))
print("blocos vistos:", txt.count("\n## "))
print("tem TERCEIRA LEVA:", "TERCEIRA LEVA" in txt)
print("tem bloco 21 (portão):", "## 21." in txt)
print("tem bloco 23 (ordem):", "## 23." in txt)
print("primeiras linhas:", " / ".join(txt.strip().splitlines()[:3])[:220])
