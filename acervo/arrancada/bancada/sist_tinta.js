// bancada/sist_tinta.js — LAB isolado (Designer de Sistemas)
// Pergunta: qual celula da colormap o UV de cada malha de carroceria usa?
// Sem navegador, sem WebGL: le o GLB (nodes/meshes/accessors) e a colormap.png.
// Uso: node bancada/sist_tinta.js
var fs = require('fs');
var path = require('path');
var zlib = require('zlib');

var MODELS = '/var/www/bancada/models';
var KIT = ['hatchback-sports', 'sedan-sports', 'race', 'suv-luxury', 'race-future', 'drag-racer'];

function glb(file) {
  var b = fs.readFileSync(file);
  var len = b.readUInt32LE(12);
  var j = JSON.parse(b.slice(20, 20 + len).toString('utf8'));
  var off = 20 + len;
  var binLen = b.readUInt32LE(off);
  var bin = b.slice(off + 8, off + 8 + binLen);
  return { j: j, bin: bin };
}

function acc(g, i) {
  var a = g.j.accessors[i], bv = g.j.bufferViews[a.bufferView];
  var tipoN = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  var start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  var stride = bv.byteStride || tipoN * 4;
  var out = [];
  for (var k = 0; k < a.count; k++) {
    var o = start + k * stride;
    var v = [];
    for (var c = 0; c < tipoN; c++) v.push(g.bin.readFloatLE(o + c * 4));
    out.push(v);
  }
  return out;
}

// PNG: le com o zlib do node (RGB/RGBA 8 bits) para nao depender de imagem externa
function png(file) {
  var b = fs.readFileSync(file);
  var pos = 8, idat = [], w = 0, h = 0, bitDepth = 0, colorType = 0;
  while (pos < b.length) {
    var len = b.readUInt32BE(pos), tipo = b.slice(pos + 4, pos + 8).toString('ascii');
    var dados = b.slice(pos + 8, pos + 8 + len);
    if (tipo === 'IHDR') {
      w = dados.readUInt32BE(0); h = dados.readUInt32BE(4);
      bitDepth = dados[8]; colorType = dados[9];
    } else if (tipo === 'IDAT') idat.push(dados);
    else if (tipo === 'IEND') break;
    pos += 12 + len;
  }
  if (bitDepth !== 8) throw new Error('bitDepth ' + bitDepth + ' nao suportado');
  var canais = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  var raw = zlib.inflateSync(Buffer.concat(idat));
  var stride = w * canais;
  var px = Buffer.alloc(w * h * 3);
  var ant = Buffer.alloc(stride);
  for (var y = 0; y < h; y++) {
    var ft = raw[y * (stride + 1)];
    var linha = raw.slice(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    var cur = Buffer.alloc(stride);
    for (var x = 0; x < stride; x++) {
      var a = x >= canais ? cur[x - canais] : 0;
      var bb = ant[x];
      var c = x >= canais ? ant[x - canais] : 0;
      var v = linha[x];
      if (ft === 1) v += a;
      else if (ft === 2) v += bb;
      else if (ft === 3) v += (a + bb) >> 1;
      else if (ft === 4) {
        var p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? bb : c);
      }
      cur[x] = v & 255;
    }
    for (var x2 = 0; x2 < w; x2++) {
      var o = (y * w + x2) * 3;
      if (canais >= 3) { px[o] = cur[x2 * canais]; px[o + 1] = cur[x2 * canais + 1]; px[o + 2] = cur[x2 * canais + 2]; }
      else { px[o] = px[o + 1] = px[o + 2] = cur[x2 * canais]; }
    }
    ant = cur;
  }
  return { w: w, h: h, px: px };
}

var tex = png(path.join(MODELS, 'Textures/colormap.png'));
console.log('colormap', tex.w + 'x' + tex.h);

function dominante(uvs, flip) {
  var cont = {}, top = 0, cor = null;
  for (var i = 0; i < uvs.length; i++) {
    var u = uvs[i][0], v = uvs[i][1];
    var x = Math.max(0, Math.min(tex.w - 1, Math.round(u * (tex.w - 1))));
    var y = Math.max(0, Math.min(tex.h - 1, Math.round((flip ? 1 - v : v) * (tex.h - 1))));
    var o = (y * tex.w + x) * 3;
    var k = (tex.px[o] << 16) | (tex.px[o + 1] << 8) | tex.px[o + 2];
    cont[k] = (cont[k] || 0) + 1;
    if (cont[k] > top) { top = cont[k]; cor = k; }
  }
  return { cor: cor, n: top, frac: +(top / uvs.length).toFixed(3) };
}

MODELS_LOOP: for (var m = 0; m < KIT.length; m++) {
  var nome = KIT[m];
  var g = glb(path.join(MODELS, nome + '.glb'));
  var achados = [];
  (g.j.meshes || []).forEach(function (me) {
    var primo = me.primitives[0];
    if (!primo.attributes.TEXCOORD_0) return;
    var uvs = acc(g, primo.attributes.TEXCOORD_0);
    var a = dominante(uvs, false), b = dominante(uvs, true);
    var melhor = b.frac > a.frac ? b : a;
    achados.push({
      malha: me.name,
      flipY_false: a.cor === null ? null : '#' + ('000000' + a.cor.toString(16)).slice(-6) + ' (' + a.frac + ')',
      flipY_true: b.cor === null ? null : '#' + ('000000' + b.cor.toString(16)).slice(-6) + ' (' + b.frac + ')',
      escolhido: melhor.cor === null ? null : '#' + ('000000' + melhor.cor.toString(16)).slice(-6),
      confianca: melhor.frac
    });
  });
  console.log('\n== ' + nome);
  achados.forEach(function (a) {
    console.log('  ' + (a.malha + '                ').slice(0, 18) +
      ' F=' + (a.flipY_false + '        ').slice(0, 18) +
      ' T=' + (a.flipY_true + '        ').slice(0, 18) +
      ' -> ' + a.escolhido + '  conf=' + a.confianca);
  });
}
