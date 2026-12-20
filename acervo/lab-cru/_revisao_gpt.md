REVISÃO DE CÓDIGO ANTES DE ENTREGAR (o dono cobrou: eu entrego com erro e ele paga o retrabalho).

PROJETO: laboratório de física de arrancada web (Three.js + WebAudio + engine-sim em WASM), servido em
https://bancada.listerfy.com.br/_lab-inercia/

REGRA DE ARQUITETURA DO DONO (decidida hoje):
1. O ambiente PADRÃO é RUA: carro com pneu no chão, motor, câmbio, embreagem, volante/inércia, piso.
   O DINAMÔMETRO é ambiente COMPLEMENTAR (só quando o jogador pagar créditos para testar ajuste/potência).
   O dinamômetro NÃO pode mandar em nada do ambiente padrão.
2. "Som é a alma": o som do motor tem que vir do engine_sim (proibido som sintético/plano B).
3. DECISÃO (b) tomada hoje: a física do motor é NOSSA (modelo de torque médio + inércia + PI de lenta);
   o engine_sim é apenas GERADOR DE SOM — recebe giro e acelerador e sintetiza. Ele nunca é "solto",
   porque solto ele morre (medido 193 -> 0 rpm) e o resultado é silêncio digital.

FATOS MEDIDOS HOJE (não invente, use estes):
- es_set_brake É a carga do dinamômetro: zerar o freio MATA a combustão (193 -> 0 rpm). Com 60 N·m vive.
- es_dyno_soft(1.0) com motor já girando: assenta em 936 rpm, desvio 20,3 rpm (oscila = natural).
- Com dyno duro es_set_dyno(1, rpm): segue degrau 900->9000 rpm em 23 ms; lenta fica cravada.
- es_torque_nm no upstream mede a REAÇÃO DO DINAMÔMETRO (pode zerar com dyno desligado havendo combustão).
- Aparelho do dono (MacBook, 8 núcleos): AudioContext 48 kHz, baseLatency 2,7 ms, outputLatency 9,1 ms.
- JSON do dono com "motor mudo": som.rpmSim=0, torqueNm=0, stats.level=2,5e-323, blocos=2018, msBlock=24,38
  (bloco de 11,61 ms), underruns=142, descartados=0, recebidos=2009, played=2008, estadoAtual.rpm=881.
- Depois da correção: rpm 917 na lenta, 1068 com pedal, blocos fluindo.

TAREFA: revisar o código abaixo e devolver uma LISTA DE DEFEITOS ordenada por gravidade, cada um com
(a) o que quebra, (b) por que, (c) a correção exata. Se não houver defeito num item, diga "ok".
Perguntas que preciso respondidas explicitamente:
P1. O caminho quente (aplica()) pode matar o motor do WASM em algum estado? (ped=0, alvo=0, tick atrasado,
    mudança de ambiente, troca de carro, aba em segundo plano, retorno do background)
P2. A cadeia de áudio pode ficar MUDA? (filtro com valor inválido, compressor com threshold errado,
    ordem dos nós, grafo desconectado ao trocar bloco/perfil, ganho mestre, gravação puxando de teto)
P3. A lenta natural que implementei (PI + variação de combustão determinística) tem erro conceitual?
    Compare com a física de um motor real: integrador, anti-windup, atraso, variação ciclo a ciclo.
    A variação deve entrar no torque GERADO (curva*pedal + governador) e não no líquido? Está certo?
P4. Riscos de eu estar "consertando o som" com DSP em vez de corrigir a fonte (regra do dono).
P5. O que eu NÃO estou vendo: liste os 3 defeitos mais prováveis que esse código tem hoje e que não
    aparecem nos sintomas acima.

CÓDIGO — worker (caminho quente):
```js
function aplica() {
  if (!ready) return;
  var thr = ped > 0.02 ? (0.12 + 0.88 * ped) : 0.10;
  // ARQUITETURA (decisão de 18/11, opção b): QUEM MANDA É A NOSSA FÍSICA.
  // O engine_sim é GERADOR DE SOM: recebe o giro da física do carro e o acelerador, e sintetiza
  // a combustão nesse giro. Ele nunca é "solto" — solto ele morre (medido: 193 -> 0 rpm), e o
  // engine_sim morto = silêncio digital (level 2,5e-323 no aparelho do dono, 18/11 00:57).
  // O ambiente (rua/bancada) muda na NOSSA física; o gerador de som é sempre o mesmo.
  var alvo = Math.max(0, Math.min(9500, Math.round(alvoRpm + lead)));
  v('es_set_dyno', [1, alvo]);
  v('es_set_throttle', [thr]);
  anota({ t: Date.now(), ambiente: ambiente, alvo: alvo, ped: +ped.toFixed(2), rpm: Math.round(rpmSim) });
}

```

CÓDIGO — fachada (cadeia de áudio):
```js
  const PERFIS = {
    notebook: { alto: 110, baixo: 4500,  dip: -4.0, motorAlto: 55,  motorShelf: -3 },
    fone:     { alto: 45,  baixo: 9000,  dip: -1.0, motorAlto: 35,  motorShelf: 0 },
    celular:  { alto: 300, baixo: 4000,  dip: -2.0, motorAlto: 80,  motorShelf: -4 },
    estudio:  { alto: 20,  baixo: 20000, dip: 0.0,  motorAlto: 20,  motorShelf: 0 }
  };
        // ---- cadeia completa (mesma do /_lab/, números iguais aos de lá) ----
        const trim = ctx.createGain(); trim.gain.value = 0.42;     // mesmo trim do /_lab/
        const eqIn = ctx.createGain();
        const BANDAS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
        const filtros = [];
        let no = eqIn;
        BANDAS.forEach((hz) => {
          const f = ctx.createBiquadFilter();
          f.type = 'peaking'; f.frequency.value = hz; f.Q.value = 1.1; f.gain.value = 0;
          no.connect(f); no = f; filtros.push(f);
        });
        const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.Q.value = 0.7;
        const shelfSub = ctx.createBiquadFilter(); shelfSub.type = 'lowshelf'; shelfSub.frequency.value = 90; shelfSub.gain.value = 0;
        const dip = ctx.createBiquadFilter(); dip.type = 'peaking'; dip.frequency.value = 3000; dip.Q.value = 0.9; dip.gain.value = -4;
        const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.Q.value = 0.7;
        no.connect(shelfSub); shelfSub.connect(hpf); hpf.connect(dip); dip.connect(lpf);
        const mestra = ctx.createGain(); mestra.gain.value = 1;
        lpf.connect(mestra);
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -8; comp.knee.value = 8; comp.ratio.value = 3;
        comp.attack.value = 0.006; comp.release.value = 0.18;
        const lim = ctx.createDynamicsCompressor();
        lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20;
        lim.attack.value = 0.001; lim.release.value = 0.06;
        const teto = ctx.createWaveShaper();
        const curva = new Float32Array(4096);
        for (let i = 0; i < 4096; i++) {
          const x = (i / 4095) * 2.8 - 1.4, a = Math.abs(x), s = x < 0 ? -1 : 1;
          curva[i] = a <= 0.7 ? x : s * (0.7 + 0.28 * (1 - Math.exp(-(a - 0.7) / 0.28)));
        }
        teto.curve = curva; teto.oversample = '2x';
        mestra.connect(comp); comp.connect(lim); lim.connect(teto);
        teto.connect(destino || ctx.destination);
        node.connect(trim); trim.connect(eqIn);
        cadeia = { eqIn: eqIn, filtros: filtros, bandas: BANDAS, hpf: hpf, dip: dip, lpf: lpf, shelfSub: shelfSub,
                   mestra: mestra, comp: comp, lim: lim, teto: teto, trim: trim };
        aplicaPerfil(perfilAtual);
```

CÓDIGO — física (marcha lenta):
```js
    // ---------------- MARCHA LENTA: PI com atraso de admissão + variação de combustão
    // O governador anterior era P puro (ganho 0,5) e cravava 900,0 rpm EXATOS — era daí que vinha
    // a sensação de "som forjado": motor real caça a lenta. Agora: integrador com anti-windup,
    // atraso de ~40 ms (coletor/ECU) e variação ciclo a ciclo da combustão (±1,5% no torque,
    // maior na lenta, como em motor de verdade). Tudo determinístico (LCG), não é ruído aleatório.
    if (S.govHist === undefined) { S.govHist = []; S.govInteg = 0; S.rng = 12345; }
    S.govHist.push(rpmMot); if (S.govHist.length > 40) S.govHist.shift();
    var rpmAtras = S.govHist[0];
    var gov = 0;
    if (ped < 0.06 && rpmMot < P.idle * 1.12) {
      var errL = P.idle - rpmAtras;
      S.govInteg = Math.max(-60, Math.min(60, S.govInteg + 1.5 * errL * dt));
      gov = Math.max(-40, Math.min(130, 0.32 * errL + S.govInteg));
    } else { S.govInteg *= 0.90; }
    // VARIAÇÃO CICLO A CICLO DA COMBUSTÃO precisa entrar no torque GERADO (curva + governador),
    // não no resultado líquido: na lenta o torque gerado é cancelado pelo atrito, então variar o
    // líquido dava 0. É o gerado que pulsa — e é por isso que motor real caça a lenta.
    S.rng = (S.rng * 1103515245 + 12345) & 0x7fffffff;
    var rn = (S.rng / 0x7fffffff) - 0.5;                 // -0,5..0,5
    S.combVar = (S.combVar || 0) * 0.90 + rn * 0.16;     // passeio lento, determinístico
    var gerado = (Te + gov) * (1 + S.combVar * (1 - 0.55 * ped));
    Te = gerado + atrito;
```
