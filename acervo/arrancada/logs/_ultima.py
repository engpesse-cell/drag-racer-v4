import json
rows = [json.loads(l) for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl') if l.strip()]
own = [d for d in rows if 'Macintosh' in str(d.get('_ua')) or 'iPhone' in str(d.get('_ua'))]
print("ultima batida dono:", max(d['_servidor_quando'] for d in own))
mac = [d for d in own if 'Macintosh' in str(d.get('_ua'))]
iph = [d for d in own if 'iPhone' in str(d.get('_ua'))]
print("ultima Mac:", max(d['_servidor_quando'] for d in mac))
print("ultima iPhone:", max(d['_servidor_quando'] for d in iph))
