#!/usr/bin/env python3
import json, re
from datetime import datetime

TARGET = ['smwl0dq8j9m6vo','smwl2yo8wqua5f','smwl331qkpxtm0','smwl3aden1c3ik',
          'smwl3afvyyd4dl','smwl49k6cg6vht','smwl49w4tph9d0','sem-id']
data = {s: [] for s in TARGET}
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl', errors='replace'):
    if '"sessao"' not in l: continue
    try: d = json.loads(l)
    except: continue
    s = d.get('sessao')
    if s in data: data[s].append(d)

for s in TARGET:
    rs = data[s]
    if not rs: continue
    rs.sort(key=lambda d: d['_servidor_quando'])
    print(f"\n######## SID={s} batidas_no_arquivo={len(rs)}")
    print(f"  PRIMEIRA {rs[0]['_servidor_quando']} motivo={rs[0].get('motivo')} ms_ab={rs[0].get('ms_desde_abertura')}")
    print(f"  ULTIMA   {rs[-1]['_servidor_quando']} motivo={rs[-1].get('motivo')} ms_ab={rs[-1].get('ms_desde_abertura')}")
    # scripts/build em qualquer batida
    scr, glo, bld, tmp = set(), set(), set(), set()
    for d in rs:
        for ln in (d.get('linhas') or []):
            if '[scripts]' in ln: scr.add(ln.split(']',1)[1].strip())
            if '[globais]' in ln: glo.add(ln.split(']',1)[1].strip())
            if '[build]' in ln: bld.add(ln.split('[build]',1)[1].strip()[:60])
            if '[tempo]' in ln: tmp.add(ln.split(']',1)[1].strip())
    print("  SCRIPTS:", scr or 'nenhuma linha [scripts] no buffer')
    print("  GLOBAIS:", glo or '-')
    print("  TEMPO:", tmp or '-')
    print("  BUILD:", bld or '-')
    # erros
    errs = []
    for d in rs:
        for ln in (d.get('linhas') or []):
            if re.search(r'\[(erro|error|exception)\]', ln, re.I): errs.append(ln)
    print(f"  ERROS({len(errs)}):", errs[:5])
    # ultimas batidas: motivo + ultimas 3 linhas
    print("  ULTIMAS 3 BATIDAS:")
    for d in rs[-3:]:
        ls = d.get('linhas') or []
        print(f"    {d['_servidor_quando']} ms_ab={d.get('ms_desde_abertura')} motivo={d.get('motivo')} enviados={d.get('enviados')} n_linhas={len(ls)}")
        for ln in ls[-3:]:
            print(f"       {ln[:170]}")
