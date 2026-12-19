// pecas/montagem.js — INSTALAR ARO E PNEU NO CARRO (as 3 frentes, juntas no carro certo).
//
// Ordem do dono (21/11/26): "roda separada, carroceria separada... posso ter uma Ferrari e
// comprar as rodas de uma Porsche pra ela, ou de uma outra Ferrari, ou uma de aluminio forjado"
//
// Este modulo e o UNICO lugar que junta as pecas no carro:
//   carroceria  -> layout/malha (corpo.js, nao muda com roda)
//   aro         -> peca com furo (PCD), cubo, ET, largura e massa
//   pneu        -> peca com medida, composto, mu, vida e desgaste
//
// Ele NAO desenha nada. Ele devolve o carro com os numeros que a fisica le (`roda`, `mu`,
// `massa`) e registra o que esta montado + a condicao de cada pneu (0..1).
//
// Estado do carro, depois de montar:
//   carro.massaBase    -> massa original (sem as rodas/pneus) — nunca soma duas vezes
//   carro.massaRodasKg -> massa das 4 rodas montadas
//   carro.conjunto     -> { di:{aro,pneu,condicao}, te:{aro,pneu,condicao} }
//   carro.pecaInstalada.aroDi / aroTe / pneuDi / pneuTe
import './rodas-catalogo.js';

const P = (typeof window !== 'undefined' ? window : globalThis).PecasRodas;
if (!P) throw new Error('montagem.js: rodas-catalogo.js nao carregou PecasRodas');

const EIXOS = ['di', 'te'];

function normaliza(conj) {
  // aceita {aro,pneu} solto (usa nos dois eixos) ou {di,te}
  if (!conj) return null;
  const temEixo = conj.di || conj.te;
  const di = temEixo ? conj.di : conj;
  const te = temEixo ? conj.te : conj;
  return {
    di: { aro: di.aro, pneu: di.pneu, condicao: di.condicao ?? 1, adaptadorMm: di.adaptadorMm ?? 0 },
    te: { aro: te.aro, pneu: te.pneu, condicao: te.condicao ?? 1, adaptadorMm: te.adaptadorMm ?? 0 }
  };
}

/** Checa as 4 combinacoes sem instalar nada: pneu x aro (cada eixo) e aro x carro (cada eixo). */
export function confere(idCarro, conj) {
  const c = normaliza(conj);
  const avisos = [];
  const bloqueios = [];
  for (const eixo of EIXOS) {
    const e = c[eixo];
    const aro = P.AROS[e.aro];
    const pneu = P.PNEUS[e.pneu];
    if (!aro) { bloqueios.push(`eixo ${eixo}: aro "${e.aro}" nao existe no catalogo`); continue; }
    if (!pneu) { bloqueios.push(`eixo ${eixo}: pneu "${e.pneu}" nao existe no catalogo`); continue; }
    const pn = P.cabeNoAro(aro, pneu);
    if (!pn.ok) bloqueios.push(`eixo ${eixo}: pneu ${pneu.largura}/${pneu.aspecto}R${pneu.aro} nao veste o aro ${aro.larguraPol}J — ${pn.motivo}`);
    const ac = P.cabeNoCarro(aro, idCarro, e.adaptadorMm, eixo);
    if (ac.estado === 'bloqueado') bloqueios.push(`eixo ${eixo}: ${aro.nome} nao entra — ${ac.motivo}`);
    else if (ac.estado === 'aviso') avisos.push(`eixo ${eixo}: ${ac.motivo}`);
  }
  return { ok: bloqueios.length === 0, bloqueios, avisos };
}

/**
 * Monta aro+pneu no carro e devolve o carro com a fisica atualizada.
 * Nao mexe em `massa` duas vezes: guarda `massaBase` na primeira montagem.
 */
export function monta(carro, idCarro, conj) {
  const c0 = normaliza(conj);
  const check = confere(idCarro, conj);
  if (!check.ok) return { ok: false, motivo: check.bloqueios.join(' | '), carro, avisos: check.avisos };

  const n = P.numeros(idCarro, {
    di: { aro: P.AROS[c0.di.aro], pneu: P.PNEUS[c0.di.pneu], condicao: c0.di.condicao },
    te: { aro: P.AROS[c0.te.aro], pneu: P.PNEUS[c0.te.pneu], condicao: c0.te.condicao }
  });

  if (carro.massaBase === undefined) carro.massaBase = carro.massa;
  carro.massa = +(carro.massaBase + n.deltaMassaKg).toFixed(1);
  carro.massaRodasKg = n.massaQuatroKg;
  carro.roda = n.raio;              // eixo motriz: manda na relacao final
  carro.rodaDianteira = n.raioDianteiro;
  carro.mu = n.mu;                  // ponderado pelo peso do eixo (tracao traseira manda)
  carro.mu_liso = n.mu_liso;
  carro.aroFuração = P.AROS[c0.te.aro].pcd;
  carro.conjunto = c0;
  carro.pecaInstalada = carro.pecaInstalada || {};
  carro.pecaInstalada.aroDi = { id: c0.di.aro, nome: P.AROS[c0.di.aro].nome };
  carro.pecaInstalada.aroTe = { id: c0.te.aro, nome: P.AROS[c0.te.aro].nome };
  carro.pecaInstalada.pneuDi = { id: c0.di.pneu, nome: P.PNEUS[c0.di.pneu].nome, condicao: c0.di.condicao };
  carro.pecaInstalada.pneuTe = { id: c0.te.pneu, nome: P.PNEUS[c0.te.pneu].nome, condicao: c0.te.condicao };

  return { ok: true, carro, numeros: n, avisos: check.avisos };
}

/** Troca SO um pneu (loja: comprar pneu novo sem tocar no aro). */
export function trocaPneu(carro, idCarro, eixo, idPneu, condicao = 1) {
  const conj = carro.conjunto || {};
  const novo = { di: conj.di, te: conj.te };
  if (!novo[eixo]) return { ok: false, motivo: 'eixo invalido' };
  novo[eixo] = { ...novo[eixo], pneu: idPneu, condicao };
  return monta(carro, idCarro, novo);
}

/** Troca SO um aro (loja: comprar roda). */
export function trocaAro(carro, idCarro, eixo, idAro, adaptadorMm = 0) {
  const conj = carro.conjunto || {};
  const novo = { di: conj.di, te: conj.te };
  if (!novo[eixo]) return { ok: false, motivo: 'eixo invalido' };
  novo[eixo] = { ...novo[eixo], aro: idAro, adaptadorMm };
  return monta(carro, idCarro, novo);
}

/**
 * RODA QUILOMETROS: desgasta os pneus montados e recalcula a fisica.
 * estilo 0,7 civil · 1,0 misto · 1,6 arrancada/queimada.
 * Devolve o desgaste de cada eixo e se algum chegou a careca (<15%).
 */
export function rodaKm(carro, idCarro, km, estilo = 1.0) {
  if (!carro.conjunto) return { ok: false, motivo: 'carro sem conjunto montado' };
  const novo = { di: { ...carro.conjunto.di }, te: { ...carro.conjunto.te } };
  const antes = {};
  let careca = false;
  for (const eixo of EIXOS) {
    const pneu = P.PNEUS[novo[eixo].pneu];
    antes[eixo] = novo[eixo].condicao;
    // consome vida proporcional ao km rodado, a partir do estado atual (nao do pneu novo)
    novo[eixo].condicao = +Math.max(0, novo[eixo].condicao - (km / pneu.vidaKm) * estilo).toFixed(3);
    if (novo[eixo].condicao < 0.15) careca = true;
  }
  const r = monta(carro, idCarro, novo);
  return { ok: r.ok, antes, depois: { di: novo.di.condicao, te: novo.te.condicao }, careca, numeros: r.numeros, carro: r.carro };
}

/** Quanto custa repor os 4 pneus e qual a vida restante (km) — para a loja. */
export function previsao(carro) {
  if (!carro.conjunto) return null;
  const out = {};
  for (const eixo of EIXOS) {
    const pneu = P.PNEUS[carro.conjunto[eixo].pneu];
    const cond = carro.conjunto[eixo].condicao;
    out[eixo] = {
      nome: pneu.nome,
      condicao: +cond.toFixed(2),
      kmRestante: Math.round(pneu.vidaKm * cond),
      custoRepor: pneu.preco,
      custoPorKm: P.custoPorKm(pneu)
    };
  }
  return out;
}

export { P as catalogo };
export default { confere, monta, trocaPneu, trocaAro, rodaKm, previsao };
