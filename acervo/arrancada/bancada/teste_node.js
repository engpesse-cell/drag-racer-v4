// teste_node.js — o engine_sim roda em node? (caminho worker, sem browser)
var fs = require('fs');
global.self = global;
global.importScripts = function () {};
global.location = { href: 'http://localhost/' };
global.XMLHttpRequest = function () {
  var s = this;
  this.responseType = ''; this.status = 0; this.response = null;
  this.open = function (m, u) { s.url = u; };
  this.send = function () {
    var p = s.url.replace(/^file:\/\//, '').split('?')[0];
    fs.readFile(p, function (err, data) {
      if (err) { s.status = 404; return; }
      s.status = 200;
      s.response = s.responseType === 'arraybuffer'
        ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data.toString('binary');
      s.onload && s.onload();
    });
  };
  this.setRequestHeader = function () {};
};
var factory = require('/var/www/bancada/engine_sim.js');
Promise.resolve(factory({ locateFile: function (f) { return '/var/www/bancada/' + f; } }))
  .then(function (m) { console.log('OK', typeof m.ccall, typeof m.FS, typeof m.HEAPF32); })
  .catch(function (e) { console.log('ERRO', String(e && e.message || e).slice(0, 300)); });
