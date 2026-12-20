// carros/index.js — REGISTRO DE CARROS.
// Carro novo = criar carros/<id>.js e acrescentar DUAS linhas aqui (import + entrada).
// A pagina monta o botao sozinha; o nucleo (fisica.js) nao precisa saber de carro nenhum.
import corvette from './corvette.js';
import ferrari from './ferrari.js';
import { instalar } from '../pecas/index.js';

export const CARROS = { corvette, ferrari };
export const ORDEM = ['corvette', 'ferrari'];

// Monta o carro EFETIVO: chassi do arquivo do carro + pecas instaladas.
// `trocas` vem da URL (?pecas=cambio:7dct@0.6,motor:ls7_cam) ou da loja.
export function montaCarro(id, trocas = {}) {
  const base = CARROS[id];
  if (!base) throw new Error('carro desconhecido: ' + id);
  const carro = JSON.parse(JSON.stringify(base));
  carro.pecas = Object.assign({}, base.pecas);
  for (const [slot, spec] of Object.entries(trocas || {})) {
    if (!spec) continue;
    carro.pecas[slot] = String(spec).split('@')[0];
    carro.pecasCond = Object.assign({}, carro.pecasCond, { [slot]: spec });
  }
  for (const [slot, idPeca] of Object.entries(carro.pecas)) instalar(carro, slot, idPeca);
  return carro;
}
export default CARROS;
