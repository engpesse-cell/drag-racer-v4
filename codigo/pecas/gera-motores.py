import json,re,glob,math
B='/var/www/bancada/'
cur=json.load(open(B+'curvas.json'))
engs={x['id']:x for x in json.load(open(B+'engines.json'))}
carros=json.load(open(B+'carros.json'))['carros']
inline={}
for p in sorted(glob.glob(B+'carros/*.js')):
    if p.endswith('/index.js'): continue
    s=open(p).read()
    mid=re.search(r"id:\s*'([^']+)'",s)
    cv=re.search(r'curva:\s*(\[\[.*?\]\])',s,re.S)
    co=re.search(r'corte:\s*(\d+)',s)
    idl=re.search(r'idle:\s*(\d+)',s)
    if not (mid and cv): continue
    try: c2=json.loads(re.sub(r'\s+','',cv.group(1)))
    except Exception: continue
    inline[mid.group(1)]={'curva':c2,'corte':int(co.group(1)) if co else None,'idle':int(idl.group(1)) if idl else 800}
# 3 PILARES: cil, layout, angV, plano, bore, stroke, rod (mm) - fonte unica do motor
DIM={
 'corsa16':(4,'I',0,'-',79.0,81.5,130.0),'civic':(4,'I',0,'-',81.0,87.2,134.0),
 'ej25':(4,'B',180,'-',99.5,79.0,131.0),'ej22b':(4,'B',180,'-',96.9,75.0,131.0),
 'vr6':(6,'V',15,'-',82.0,90.3,164.0),'opala':(4,'I',0,'-',101.6,88.9,150.0),
 'kohler':(2,'V',90,'-',83.0,69.0,110.0),'shovel':(2,'V',45,'-',92.1,96.8,190.0),
 'busa':(4,'I',0,'-',81.0,63.0,120.0),'2jz':(6,'I',0,'-',86.0,86.0,142.0),
 'audi':(5,'I',0,'-',82.5,92.8,144.0),'bmw':(6,'I',0,'-',84.0,89.6,140.0),
 'ls':(8,'V',90,'cross',99.0,92.0,155.0),'corvette':(8,'V',90,'cross',104.8,101.6,167.6),
 'ferrari':(8,'V',90,'flat',94.0,81.0,145.0),'hayabusa':(4,'I',0,'-',81.0,63.0,120.0),
 'mustang':(8,'V',90,'cross',92.2,92.7,150.0),'camaro':(8,'V',90,'cross',103.25,92.0,155.0),
 'gtr':(6,'V',60,'-',95.5,88.4,144.0),'porsche':(6,'B',180,'-',91.0,76.4,120.0),
 'm3':(6,'I',0,'-',87.0,91.0,139.0),'evo':(4,'I',0,'-',85.0,88.0,150.0),
 'hellcat':(8,'V',90,'cross',103.9,90.9,155.0),'rs3':(5,'I',0,'-',82.5,92.8,144.0),
 'rx7':(2,'R',0,'wankel',None,None,105.0),'c10':(8,'V',90,'cross',108.0,101.6,152.0),
 'trx':(1,'I',0,'-',96.0,82.0,120.0),'lfa':(10,'V',90,'flat',88.0,79.0,140.0),
 'radial5':(5,'S',72,'radial',108.0,120.0,180.0),'radial9':(9,'S',40,'radial',120.0,140.0,200.0),
 'merlin':(12,'V',60,'-',139.7,152.4,170.0),'f1':(12,'V',65,'-',87.0,41.4,105.0)}
# curva estimada: (hp, rpm_hp, Nm, rpm_Nm, corte)
SIN={
 'mustang':(435,6500,542,4250,7000),'camaro':(455,6000,617,4600,6500),'gtr':(565,6800,637,4000,7000),
 'porsche':(420,6500,500,1900,7500),'m3':(343,7900,365,4900,8000),'evo':(291,6500,400,3500,7000),
 'hellcat':(717,6200,881,4800,6200),'rs3':(400,5850,480,1900,7000),'rx7':(280,6500,314,5000,8000),
 'c10':(230,4600,500,3000,5000),'trx':(28,5000,42,4000,6000),'lfa':(560,8700,480,6800,9000),
 'radial5':(160,2100,560,1500,2600),'radial9':(350,2200,1130,1600,2700),
 'merlin':(1565,3000,3700,2200,3200),'f1':(750,17000,420,14000,18000)}
V_VAL={'I':0,'B':180,'V':90,'R':0,'S':0}
# WANKEL: raio da geratriz e excentricidade em mm (13B: 105 / 15)
ROTOR={'rx7':(105.0,15.0)}
MOT={}
def curva_de(hp,hpr,nm,nmr,corte,idle=800):
    tHp=hp*7127.0/hpr
    ks=[idle,min(hpr,nmr),max(hpr,nmr),corte]
    ts=[min(nm*0.55,tHp*0.6),0,0,0]
    ts[1]=nm if nmr<=hpr else tHp
    ts[2]=nm if nmr>hpr else tHp
    ts[3]=ts[2]*0.72
    pts=[]
    for k,t in zip(ks,ts):
        pts.append((int(k),round(t,1),round(t*k/7127.0,1)))
    return pts
ALIAS={'supra':'2jz','gtr':'gtr','rs3':'rs3'}
for c in carros:
    cid=c['id']
    eid=ALIAS.get(cid) or c.get('motor') or cid
    if eid not in cur and eid not in inline:
        if cid in cur: eid=cid
        elif cid in inline: eid=cid
        elif cid in DIM: eid=cid
    if eid in cur: cv=[[r,n] for r,n,h in cur[eid]['curva']]; corte=cur[eid].get('redline') or 7000; d=cur[eid]
    elif eid in inline: cv=inline[eid]['curva']; corte=inline[eid].get('corte') or 7000; d=inline[eid]
    else: cv=None; corte=None; d=None
    dim=DIM.get(cid) or DIM.get(eid)
    if not dim: continue
    if cv is None:
        if cid in SIN: cv=curva_de(*SIN[cid])
        elif eid in SIN: cv=curva_de(*SIN[eid])
        else: continue
    if corte is None: corte=cv[-1][0]
    hp=max(p[1]*p[0]/7127.0 for p in cv); nm=max(p[1] for p in cv)
    e={'id':eid,'nome':(d or {}).get('nome') or c.get('motor') or eid,
       'cyls':dim[0],'layout':dim[1],'angV':dim[2] or V_VAL.get(dim[1],0),
       'plano':dim[3],'bore':dim[4],'stroke':dim[5],'rod':dim[6],
       'raio':ROTOR.get(eid,(None,))[0],'excent':ROTOR.get(eid,(0,15.0))[1],
       'idle':(d or {}).get('idle') or 800,'corte':int(corte),
       'curva':cv,'hp':round(hp,1),'nm':round(nm,1),'massa':110+dim[0]*11,
       'mr':(engs.get(eid) or {}).get('mr'),'node':(engs.get(eid) or {}).get('node'),
       'deFabrica':[c['id']],'preco':max(1800,int(round(hp*130,-2))),
       'nivel':1 if hp<160 else 2 if hp<260 else 4 if hp<400 else 6 if hp<560 else 8 if hp<700 else 10}
    if eid in MOT: MOT[eid]['deFabrica'].append(c['id'])
    else: MOT[eid]=e
for eid,h in SIN.items():
    if eid in MOT or eid not in DIM: continue
    cv=curva_de(*h); dim=DIM[eid]; hpm=max(p[1]*p[0]/7127.0 for p in cv); nmm=max(p[1] for p in cv)
    MOT[eid]={'id':eid,'nome':(engs.get(eid) or {}).get('nome') or eid,'cyls':dim[0],'layout':dim[1],
      'angV':dim[2] or V_VAL.get(dim[1],0),'plano':dim[3],'bore':dim[4],'stroke':dim[5],'rod':dim[6],
      'raio':ROTOR.get(eid,(None,))[0],'excent':ROTOR.get(eid,(0,15.0))[1],
      'idle':700,'corte':int(cv[-1][0]),'curva':cv,'hp':round(hpm,1),'nm':round(nmm,1),'massa':110+dim[0]*11,
      'mr':(engs.get(eid) or {}).get('mr'),'node':(engs.get(eid) or {}).get('node'),'deFabrica':[],
      'preco':max(1800,int(round(hpm*130,-2))),
      'nivel':1 if hpm<160 else 2 if hpm<260 else 4 if hpm<400 else 6 if hpm<560 else 8 if hpm<700 else 10}
ordem=sorted(MOT, key=lambda k:-MOT[k]['hp'])
reg={'versao':1,'_leia':'REGISTRO DE MOTORES - cada motor tem os proprios dados (3 pilares, curva, corte, massa, preco, nivel). O carro so aponta para o id.','motores':[MOT[k] for k in ordem]}
json.dump(reg,open(B+'motores.json','w'),ensure_ascii=False,indent=1)
js='// GERADO por pecas/gera-motores.py - nao editar a mao (fonte: motores.json)\n'
js+='(function(g){var M='+json.dumps(MOT,ensure_ascii=False,separators=(',',':'))+';'
js+='g.MOTORES=M;g.MOTORES_ORDEM='+json.dumps(ordem)+';'
js+='g.motorPorId=function(i){return M[i]||null;};'
js+='g.motoresDoCarro=function(c){var o=[];for(var k in M){if(M[k].deFabrica.indexOf(c)>=0)o.push(M[k]);}return o;};'
js+='})(typeof window!=="undefined"?window:globalThis);\n'
open(B+'pecas/motores.js','w').write(js)
print('motores:',len(MOT),'| json',len(open(B+'motores.json').read()),'bytes | js',len(js),'bytes')
for k in ordem[:6]: print(' ',k,MOT[k]['cyls'],MOT[k]['layout'],MOT[k]['hp'],'hp','R$',MOT[k]['preco'],'nv',MOT[k]['nivel'])
print('corsa16:',MOT['corsa16']['hp'],'| ferrari:',MOT['ferrari']['hp'],'| carros sem motor:',[c['id'] for c in carros if c['id'] not in [x for k in MOT for x in MOT[k]['deFabrica']]])

