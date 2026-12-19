// carros/index.js — REGISTRO DE CARROS. UM CARRO = UM ARQUIVO.
//
// Ordem do dono (16/11/26): "já temos a Ferrari 458 e a Corvette alinhadas — usa eles pra
// estruturar o jogo". Carro novo = criar `carros/<id>.js` com a ficha real e acrescentar
// DUAS linhas aqui. O núcleo (fisica.js) não sabe de carro nenhum: ele recebe números.
//
// Ordem do dono (17/11/26): "esquece licença, agora é só eu e meu amigo jogando" — os
// modelos que já estavam no disco entram no jogo (bmw, ls, 2jz, audi, impreza) e o corpo
// em código do EJ25 passa a ser carro de verdade (`carro3d: 'codigo:ej25'`).
import corvette from './corvette.js';
import ferrari from './ferrari.js';
import ej25 from './ej25.js';
import ej22b from './ej22b.js';
import bmw from './bmw.js';
import ls from './ls.js';
import supra from './2jz.js';
import audi from './audi.js';
import corsa16 from './corsa16.js';
import { instalar } from '../pecas/index.js';

export const CARROS = {
  ferrari: ferrari,
  corvette: corvette,
  ej25: ej25,
  ej22b: ej22b,
  bmw: bmw,
  ls: ls,
  '2jz': supra,
  audi: audi,
  corsa16: corsa16
};

// Ordem de aparição na garagem. Quem manda é o dono; hoje: 458 primeiro.
export const ORDEM = ['ferrari', 'corvette', 'ej25', 'ej22b', 'bmw', 'ls', '2jz', 'audi'];

// trocas = { slot: { id, condicao } } vindo do save (ou { slot: 'id' } para teste rápido).
// Devolve uma CÓPIA: o arquivo do carro nunca é mutado.
export function montaCarro(id, trocas = {}) {
  const base = CARROS[id];
  if (!base) throw new Error('carro desconhecido: ' + id);
  const carro = JSON.parse(JSON.stringify(base));
  carro.pecas = Object.assign({}, base.pecas);
  carro.pecaInstalada = {};
  for (const [slot, valor] of Object.entries(trocas || {})) {
    if (!valor) continue;
    const idPeca = typeof valor === 'string' ? valor : valor.id;
    const condicao = typeof valor === 'string' ? 1 : (valor.condicao === undefined ? 1 : valor.condicao);
    if (!idPeca) continue;
    carro.pecas[slot] = idPeca;
    instalar(carro, slot, idPeca, condicao);
  }
  return carro;
}

export default CARROS;
