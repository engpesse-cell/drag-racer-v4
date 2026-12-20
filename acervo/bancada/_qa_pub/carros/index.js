// carros/index.js — REGISTRO DE CARROS. UM CARRO = UM ARQUIVO.
//
// Ordem do dono (16/11/26): "já temos a Ferrari 458 e a Corvette alinhadas — usa eles pra
// estruturar o jogo". Carro novo = criar `carros/<id>.js` com a ficha real e acrescentar
// DUAS linhas aqui. O núcleo (fisica.js) não sabe de carro nenhum: ele recebe números.
//
// O que este arquivo NÃO faz: preço, desbloqueio, ordem de compra. O carro é o arquivo.
// O que ele FAZ (desde 16/11, ao trazer a loja): `montaCarro()` devolve o carro EFETIVO —
// chassi do arquivo + peças instaladas (pecas/index.js aplica o `efeito` de cada peça).
// Quem manda no efeito é o catálogo de peças, não este registro.
import corvette from './corvette.js';
import ferrari from './ferrari.js';
import { instalar } from '../pecas/index.js';

export const CARROS = { ferrari: ferrari, corvette: corvette };

// Ordem de aparição na garagem. Quem manda é o dono; hoje: 458 primeiro.
export const ORDEM = ['ferrari', 'corvette'];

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
