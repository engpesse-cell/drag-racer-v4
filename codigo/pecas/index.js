// pecas/index.js — INSTALAR, PRECIFICAR E VENDER.
// O carro aponta o id; aqui o efeito da peca entra no carro, e a condicao (usado 0..1)
// desconta desempenho proporcionalmente.
import { CATALOGOS } from './catalogos.js';

export function achaPeca(slot, id) {
  const cat = CATALOGOS[slot];
  return cat && cat[id] ? { ...cat[id], slot, id } : null;
}

export function instalar(carro, slot, id, condicao = 1) {
  const peca = achaPeca(slot, id);
  if (!peca) return carro;
  const e = peca.efeito || {};
  for (const [campo, valor] of Object.entries(e)) {
    if (campo === 'marchas') carro.marchas = valor.slice();
    else if (campo === 'modos') carro.modos = Object.assign({}, carro.modos, valor);
    else if (campo === 'curva') carro.curva = valor.map(([r, t]) => [r, t * (0.75 + 0.25 * condicao)]);
    else if (campo === 'mu') carro.mu = valor * (0.80 + 0.20 * condicao);
    else if (campo === 'Tcap_max') carro.Tcap_max = valor * (0.70 + 0.30 * condicao);
    else carro[campo] = valor;
  }
  carro.pecaInstalada = carro.pecaInstalada || {};
  carro.pecaInstalada[slot] = { id, condicao, nome: peca.nome };
  return carro;
}

export function precoDaPeca(slot, id, condicao = 1) {
  const p = achaPeca(slot, id);
  if (!p) return null;
  if (condicao >= 0.999) return p.preco;
  const usado = p.precoUsado || Math.round(p.preco * 0.65);
  return Math.round(usado + (p.preco - usado) * (condicao - 0.5) / 0.5);
}

// vender a peca que esta no carro (a loja paga ~65% do valor de tabela)
export function precoDeVenda(slot, id, condicao = 1) {
  const p = achaPeca(slot, id);
  return p ? Math.round(precoDaPeca(slot, id, condicao) * 0.65) : 0;
}

export function vitrine() {
  return Object.entries(CATALOGOS).map(([slot, itens]) => ({
    slot,
    pecas: Object.entries(itens).map(([id, p]) => ({ id, nome: p.nome, preco: p.preco, precoUsado: p.precoUsado })),
  }));
}

export function validaInstalacao(slot, id) {
  return !!achaPeca(slot, id);
}

export default { instalar, precoDaPeca, precoDeVenda, vitrine, validaInstalacao };
