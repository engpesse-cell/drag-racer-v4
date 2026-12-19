window.Carga = (function () {
  var ITENS = [["cenario","levantando o cenario"],["veiculo","montando o veiculo"],
    ["rodas","assentando as rodas"],["adversario","trazendo o adversario"]];
  var el=null,barra=null,rot=null,pct=null,t0=0,ativo=false,pronto=false;
  function monta() {
    if (el) return;
    el = document.createElement("div"); el.id = "carga-tela";
    el.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:#0a0a0c;"+
      "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#e8e8ea";
    el.innerHTML = "<div style=\"letter-spacing:.35em;font-size:13px;opacity:.75\">DRAG RACER V4</div>"+
      "<div id=\"cb-rot\" style=\"font-size:15px\"></div>";
    el.innerHTML += "<div style=\"width:280px;height:6px;background:#22222a;border-radius:3px;overflow:hidden\">"+
      "<i id=\"cb-bar\" style=\"display:block;height:100%;width:0;background:#c62828\"></i></div>"+
      "<div id=\"cb-pct\" style=\"font-size:12px;opacity:.7\">0%</div>";
    document.body.appendChild(el);
    rot = el.querySelector("#cb-rot"); barra = el.querySelector("#cb-bar"); pct = el.querySelector("#cb-pct");
  }
  function passo() {
    if (!ativo || pronto) return;
    var p = window.__pronto || {}, feitos = 0, falta = "";
    for (var i = 0; i < ITENS.length; i++) {
      if (p[ITENS[i][0]]) feitos++; else if (!falta) falta = ITENS[i][1];
    }
    var pc = Math.round(feitos * 100 / ITENS.length);
    var seg = Math.round((Date.now() - t0) / 1000);
    rot.textContent = falta ? falta + "..." : "pronto";
    barra.style.width = pc + "%";
    pct.textContent = pc + "% . " + seg + "s";
    if (feitos === ITENS.length) return libera();
    setTimeout(passo, 120);
  }
  function libera() {
    pronto = true;
    rot.textContent = "toque para comecar";
    pct.textContent = "100% . som do motor no clique";
    barra.style.width = "100%";
    el.style.cursor = "pointer";
    el.addEventListener("click", fim);
    addEventListener("keydown", fim);
  }
  function fim() {
    if (!pronto) return;
    window.__telaCarregando = false;
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = null; ativo = false;
  }
  function entra() {
    if (ativo) return;
    ativo = true; t0 = Date.now();
    window.__telaCarregando = true;
    monta(); passo();
  }
  return { entra: entra, sai: function () { pronto = true; fim(); },
           ligado: function () { return ativo; } };
})();
