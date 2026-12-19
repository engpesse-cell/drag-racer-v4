/* hdr-env.js — iluminacao por HDR de verdade, sem dependencia de addon.
   Le .hdr (Radiance RGBE, RLE) e devolve DataTexture equirretangular para o
   PMREMGenerator do three. Custo zero: HDRI CC0 do Poly Haven. */
(function (root) {
  'use strict';

  function parse(buf) {
    var u8 = new Uint8Array(buf), i = 0, res = null, s, j, k;
    // cabecalho: linhas de texto; vazias separam; a linha "-Y h +X w" fecha
    while (i < u8.length) {
      j = i;
      while (j < u8.length && u8[j] !== 10) j++;
      s = '';
      for (k = i; k < j; k++) s += String.fromCharCode(u8[k]);
      i = j + 1;
      res = /-Y\s+(\d+)\s+\+X\s+(\d+)/.exec(s);
      if (res) break;
    }
    if (!res) throw new Error('HDR sem cabecalho de resolucao');
    var h = +res[1], w = +res[2];
    var data = new Float32Array(w * h * 4);
    var p = i, x, y, c, cnt, run, v, e, f, o;

    for (y = 0; y < h; y++) {
      var novoRLE = (u8[p] === 2 && u8[p + 1] === 2 && (((u8[p + 2] << 8) | u8[p + 3]) === w));
      if (novoRLE) {
        p += 4;
        var canal = new Uint8Array(w * 4);
        for (c = 0; c < 4; c++) {
          x = 0;
          while (x < w) {
            cnt = u8[p++];
            if (cnt > 128) {
              run = cnt - 128; v = u8[p++];
              for (k = 0; k < run; k++) canal[c * w + x++] = v;
            } else {
              for (k = 0; k < cnt; k++) canal[c * w + x++] = u8[p++];
            }
          }
        }
        for (x = 0; x < w; x++) {
          o = (y * w + x) * 4;
          e = canal[3 * w + x];
          f = e ? Math.pow(2, e - 128) / 256 : 0;
          data[o] = canal[x] * f;
          data[o + 1] = canal[w + x] * f;
          data[o + 2] = canal[2 * w + x] * f;
          data[o + 3] = 1;
        }
      } else {
        for (x = 0; x < w; x++) {
          e = u8[p + 3];
          f = e ? Math.pow(2, e - 128) / 256 : 0;
          o = (y * w + x) * 4;
          data[o] = u8[p] * f;
          data[o + 1] = u8[p + 1] * f;
          data[o + 2] = u8[p + 2] * f;
          data[o + 3] = 1;
          p += 4;
        }
      }
    }
    return { w: w, h: h, data: data };
  }

  // carrega e devolve a textura equirretangular pronta
  function carrega(url, cb, erro) {
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HDR HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(function (buf) {
      var img = parse(buf);
      var tex = new THREE.DataTexture(img.data, img.w, img.h, THREE.RGBAFormat, THREE.FloatType);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      cb(tex, img.w, img.h);
    }).catch(function (e) {
      if (erro) erro(e); else console.warn('[hdr-env]', e);
    });
  }

  root.HDRENV = { carrega: carrega, parse: parse };
})(typeof window !== 'undefined' ? window : this);
