window.Defeitos = (function () {
  var aplicado = false, info = null;
  function cvDo(img) {
    var c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0); return c;
  }
  function remendos(g, w, h) {
    for (var i = 0; i < 12; i++) {
      var x = Math.random()*w, y = Math.random()*h;
      var ww = 40+Math.random()*120, hh = 25+Math.random()*80;
      g.fillStyle = 'rgba(14,15,17,.62)'; g.fillRect(x,y,ww,hh);
      g.strokeStyle = 'rgba(12,14,16,.5)'; g.lineWidth = 2; g.strokeRect(x,y,ww,hh);
      g.beginPath(); g.moveTo(x,y);
      for (var j = 0; j < 4; j++) { x += (Math.random()-0.5)*40; y += (Math.random()-0.5)*40; g.lineTo(x,y); }
      g.stroke();
    }
  }
  function trilhas(g, w, h) {
    for (var i = 0; i < 2; i++) {
      var yy = h * (0.34 + i * 0.3);
      var gr = g.createLinearGradient(0, yy-14, 0, yy+14);
      gr.addColorStop(0,'rgba(10,10,11,0)'); gr.addColorStop(0.5,'rgba(10,10,11,.38)'); gr.addColorStop(1,'rgba(10,10,11,0)');
      g.fillStyle = gr; g.fillRect(0, yy-14, w, 28);
    }
  }
  // BORRACHA QUEIMADA NA LARGADA (21/11): o pneu cruza a faixa e deixa marca.
  function borrachaXadrez(g, w, h) {
    for (var l = 0; l < 2; l++) {
      var yc = h * (l ? 0.78 : 0.22);
      for (var t = 0; t < 2; t++) {
        var xc = w * (t ? 0.62 : 0.38);
        g.fillStyle = 'rgba(9,9,11,.5)';
        g.fillRect(xc - 4, yc - 13, 8, 26);
      }
    }
  }
  function lascas(g, w, h) {
    for (var k = 0; k < 900; k++) {
      var px = Math.random()*w, py = Math.random()*h;
      g.fillStyle = 'rgba(22,25,28,' + (0.25+Math.random()*0.55).toFixed(2) + ')';
      g.fillRect(px, py, 1+Math.random()*3, 1+Math.random()*3);
    }
  }
  function aplica() {
    if (aplicado || !window.__cena) return;
    var cont = { asfalto: 0, xadrez: 0, meiofio: 0 };
    window.__cena.traverse(function (o) {
      if (!o.isMesh || !o.material || !o.material.map) return;
      var m = o.material.map, img = m.image;
      if (!img || !img.width) return;
      if (o.__defeitosOk) return;
      var src = img.src || '', novo = null, g = null;
      var largo = (img.width >= 512 && m.repeat && m.repeat.x > 40);
      if (src.indexOf('asfalto-tile') >= 0 || largo) {
        novo = cvDo(img); g = novo.getContext('2d');
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = 'rgba(118,120,124,1)'; g.fillRect(0, 0, img.width, img.height);
        g.globalCompositeOperation = 'source-over';
        remendos(g, img.width, img.height); trilhas(g, img.width, img.height);
        cont.asfalto++;
      } else if (!src && img.width === 128 && m.repeat && m.repeat.y >= 2) {
        novo = cvDo(img);
        lascas(novo.getContext('2d'), img.width, img.height);
        borrachaXadrez(novo.getContext('2d'), img.width, img.height);
        cont.xadrez++;
      } else if (!src && img.width === 256 && m.repeat && m.repeat.x >= 40) {
        novo = cvDo(img); lascas(novo.getContext('2d'), img.width, img.height); cont.meiofio++;
      }
      if (!novo) return;
      var t = new THREE.CanvasTexture(novo);
      t.wrapS = m.wrapS; t.wrapT = m.wrapT;
      if (t.repeat && m.repeat) t.repeat.copy(m.repeat);
      t.anisotropy = m.anisotropy;
      t.needsUpdate = true;
      o.material.map = t; o.material.needsUpdate = true; o.__defeitosOk = true;
    });
    aplicado = cont.asfalto > 0 && cont.xadrez > 0 && cont.meiofio > 0;
    if (!info) info = { asfalto: 0, xadrez: 0, meiofio: 0 };
    info.asfalto += cont.asfalto; info.xadrez += cont.xadrez; info.meiofio += cont.meiofio;
    window.__defeitos = info;
  }
  function liga() {
    var n = 0;
    var t = setInterval(function () {
      n++;
      if (window.__cena) aplica();
      if (aplicado || n > 300) clearInterval(t);
    }, 500);
  }
  return { liga: liga, aplica: aplica, info: function () { return info; } };
})();
if (document.readyState === 'loading') {
  addEventListener('DOMContentLoaded', function () { window.Defeitos.liga(); });
} else { window.Defeitos.liga(); }
