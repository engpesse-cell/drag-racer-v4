#!/usr/bin/env python3
"""chama_ferramenta.py <nome> [args_json] — chama uma ferramenta da ponte MCP e imprime o texto."""
import json
import sys
import urllib.request

BASE = "http://127.0.0.1:8000/mcp"
nome = sys.argv[1]
args = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}


def post(payload, sid=None):
    req = urllib.request.Request(BASE, data=json.dumps(payload).encode(), method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json, text/event-stream")
    if sid:
        req.add_header("Mcp-Session-Id", sid)
    r = urllib.request.urlopen(req, timeout=40)
    return r.headers.get("Mcp-Session-Id"), r.read().decode("utf-8", "replace")


sid, _ = post({"jsonrpc": "2.0", "id": 1, "method": "initialize",
               "params": {"protocolVersion": "2025-06-18", "capabilities": {},
                          "clientInfo": {"name": "cli", "version": "1"}}})
try:
    post({"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
except Exception:
    pass
_, corpo = post({"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                 "params": {"name": nome, "arguments": args}}, sid)
txt = corpo
try:
    d = json.loads(corpo.split("data: ", 1)[-1] if "data: " in corpo else corpo)
    txt = d["result"]["content"][0]["text"]
    if d["result"].get("isError"):
        txt = "[ERRO] " + txt
except Exception:
    pass
print(txt[:3000])
